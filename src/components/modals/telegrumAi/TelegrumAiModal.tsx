import {
  memo, useEffect, useMemo, useRef, useState,
} from '../../../lib/teact/teact';
import { getActions, withGlobal } from '../../../global';

import type { ApiFormattedText } from '../../../api/types';
import type { AiEditorContent, AiEditorResult, TabState } from '../../../global/types';
import { MAIN_THREAD_ID } from '../../../api/types';

import { SUPPORTED_TRANSLATION_LANGUAGES } from '../../../config';
import { getCanPostInChat } from '../../../global/helpers';
import {
  selectChat, selectChatFullInfo, selectIsCurrentUserPremium, selectTopic, selectTranslationLanguage,
} from '../../../global/selectors';
import buildClassName from '../../../util/buildClassName';
import {
  allowChatForAi, buildChatLog, type ChatLog, getActiveAiProvider, getAiFailureKey, getAiProvider,
  getIsChatAllowedForAi, runAiTextTool, suggestReplies, summarizeChatLog, type TelegrumAiFailure,
} from '../../../util/telegrumAi';
import { type TelegrumAiChatTool, type TelegrumAiTextTool, TEXT_TOOLS } from '../../../util/telegrumAi/prompts';

import useDerivedState from '../../../hooks/useDerivedState';
import useFlag from '../../../hooks/useFlag';
import useLang from '../../../hooks/useLang';
import useLastCallback from '../../../hooks/useLastCallback';

import Icon from '../../common/icons/Icon';
import TelegrumIcon from '../../common/TelegrumIcon';
import {
  AiEditorCopyButton, AiEditorPreview, AiEditorResultArea,
} from '../../middle/composer/AiMessageEditorModal/AiEditorShared';
import Button from '../../ui/Button';
import Select from '../../ui/Select';
import TextArea from '../../ui/TextArea';
import Island, { IslandDescription, IslandTitle } from '@gili/layout/Island';
import Modal, {
  ModalCloseButton, ModalFooterActions, ModalHeader, ModalTitle,
} from '@gili/modal/Modal';
import CheckboxField from '@gili/templates/CheckboxField';

import styles from './TelegrumAi.module.scss';

export type OwnProps = {
  modal: NonNullable<TabState['telegrumAiModal']>;
  isOpen: boolean;
};

type StateProps = {
  chatTitle: string;
  languageCode: string;
  isPremium?: boolean;
  canPost?: boolean;
};

const SUMMARY_COUNTS = [50, 100, 200];
const REPLIES_CONTEXT_COUNT = 20;
const CUSTOM_PROMPT_MAX_LENGTH = 300;
const CHAT_TOOL_TITLES = {
  summary: 'TelegrumAiSummary',
  replies: 'TelegrumAiReplies',
  translateChat: 'TelegrumAiTranslateChat',
} as const satisfies Record<TelegrumAiChatTool, string>;

const TelegrumAiModal = ({
  modal, isOpen, chatTitle, languageCode: initialLanguageCode, isPremium, canPost,
}: OwnProps & StateProps) => {
  const {
    closeTelegrumAiModal, openTelegrumAiSettingsModal, replaceInputContent, requestChatTranslation,
    requestAiProviderChatTranslation, openPremiumModal,
  } = getActions();
  const {
    chatId, threadId, content, chatTool, isFromInput,
  } = modal;

  const lang = useLang();
  const provider = useDerivedState(getAiProvider);
  const activeProvider = provider?.model ? provider : undefined;

  const [textTool, setTextTool] = useState<TelegrumAiTextTool | undefined>(modal.textTool);
  const [languageCode, setLanguageCode] = useState(initialLanguageCode);
  const [customPrompt, setCustomPrompt] = useState('');
  const [messagesCount, setMessagesCount] = useState(SUMMARY_COUNTS[0]);
  const [isLoading, startLoading, stopLoading] = useFlag();
  const [failure, setFailure] = useState<TelegrumAiFailure>();
  const [result, setResult] = useState<AiEditorResult>();
  const [replies, setReplies] = useState<string[]>();
  const [resultKey, setResultKey] = useState(0);
  const [pendingLog, setPendingLog] = useState<ChatLog>();
  const [hasConsent, setHasConsent] = useState(!activeProvider || getIsChatAllowedForAi(chatId));
  const [shouldRemember, setShouldRemember] = useState(false);
  // Only the last request may show its result
  const requestIdRef = useRef(0);

  const title = chatTool ? lang(CHAT_TOOL_TITLES[chatTool]) : lang('TelegrumAiTools');
  const isChatTranslation = chatTool === 'translateChat';
  const canTranslateChat = Boolean(activeProvider || isPremium);
  const hasLanguage = textTool === 'translate' || chatTool === 'summary' || (isChatTranslation && canTranslateChat);
  const canApply = Boolean(result) && !isLoading && !chatTool && canPost;
  const engineName = activeProvider ? activeProvider.host : 'Telegram AI';

  const languages = useMemo(() => {
    const names = new Intl.DisplayNames([lang.code], { type: 'language' });
    return SUPPORTED_TRANSLATION_LANGUAGES
      .map((code) => ({ code, name: names.of(code)! }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [lang.code]);

  useEffect(() => () => {
    requestIdRef.current++;
  }, []);

  useEffect(() => {
    if (textTool && textTool !== 'custom') void run(textTool);
    if (chatTool && !isChatTranslation) void run();
    // The first run follows the button that opened the window, the next ones follow the controls in it
    // eslint-disable-next-line react-hooks-static-deps/exhaustive-deps
  }, []);

  const run = useLastCallback(async (tool?: TelegrumAiTextTool, isAllowed = hasConsent, log?: ChatLog) => {
    const requestId = ++requestIdRef.current;
    setFailure(undefined);
    setResult(undefined);
    setReplies(undefined);
    if (chatTool && !log) setPendingLog(undefined);

    if (tool && !isAllowed) {
      stopLoading();
      return;
    }

    startLoading();
    if (tool) {
      const response = await runAiTextTool({ content: content!, tool, languageCode, customPrompt });
      if (requestId !== requestIdRef.current) return;
      if (response.error) setFailure(response);
      else setResult(response.result);
    } else {
      await runChatTool(requestId, isAllowed, log);
      if (requestId !== requestIdRef.current) return;
    }
    setResultKey((current) => current + 1);
    stopLoading();
  });

  const runChatTool = useLastCallback(async (requestId: number, isAllowed: boolean, collectedLog?: ChatLog) => {
    const isSummary = chatTool === 'summary';
    const log = collectedLog || await buildChatLog(
      chatId, threadId, isSummary ? messagesCount : REPLIES_CONTEXT_COUNT,
    );
    if (requestId !== requestIdRef.current) return;

    if (!log.count) {
      setFailure({ error: 'noText' });
      return;
    }

    setPendingLog(log);
    if (!isAllowed) return;

    const response = isSummary ? await summarizeChatLog(log.text, languageCode) : await suggestReplies(log.text);
    if (requestId !== requestIdRef.current) return;
    if (response.error) setFailure(response);
    else if ('replies' in response) setReplies(response.replies);
    else setResult({ type: 'text', text: response.text });
  });

  const handleClose = useLastCallback(() => {
    closeTelegrumAiModal();
  });

  const handleSettingsClick = useLastCallback(() => {
    closeTelegrumAiModal();
    openTelegrumAiSettingsModal();
  });

  const handleToolSelect = useLastCallback((tool: TelegrumAiTextTool) => {
    setTextTool(tool);
    if (tool === 'custom') {
      requestIdRef.current++;
      stopLoading();
      setResult(undefined);
      setFailure(undefined);
      return;
    }
    void run(tool);
  });

  const handleCountChange = useLastCallback((e: React.ChangeEvent<HTMLSelectElement>) => {
    requestIdRef.current++;
    stopLoading();
    setPendingLog(undefined);
    setMessagesCount(Number(e.currentTarget.value));
  });

  const handleRun = useLastCallback(() => {
    void run(textTool);
  });

  const handleAllow = useLastCallback(() => {
    // The provider could have been disconnected or replaced in another window
    if (getActiveAiProvider()?.host !== activeProvider?.host) {
      closeTelegrumAiModal();
      return;
    }
    if (shouldRemember) allowChatForAi(chatId);
    setHasConsent(true);

    if (isChatTranslation) {
      handleTranslateChat();
      return;
    }
    void run(textTool, true, pendingLog);
  });

  const handleTranslateChat = useLastCallback(() => {
    if (activeProvider) requestAiProviderChatTranslation({ chatId, toLanguageCode: languageCode });
    else requestChatTranslation({ chatId, toLanguageCode: languageCode });
    closeTelegrumAiModal();
  });

  const applyContent = useLastCallback((nextContent: AiEditorContent) => {
    replaceInputContent({ chatId, threadId, content: nextContent });
    closeTelegrumAiModal();
  });

  const handleApply = useLastCallback(() => {
    applyContent(
      result!.type === 'text' ? { type: 'text', text: (result as { text: ApiFormattedText }).text } : result!,
    );
  });

  const shouldAskConsent = !hasConsent && !failure && (
    isChatTranslation ? canTranslateChat : chatTool ? Boolean(pendingLog) : textTool && textTool !== 'custom'
  );
  const isCustomReady = textTool === 'custom' && Boolean(customPrompt.trim());
  const shouldShowResult = isLoading || Boolean(result);

  function renderConsent() {
    const key = isChatTranslation ? 'TelegrumAiConsentTranslation'
      : chatTool ? 'TelegrumAiConsentChat' : 'TelegrumAiConsentText';
    return (
      <Island className={styles.consent}>
        <div className={styles.consentHeader}>
          <TelegrumIcon name="lock" />
          <span className={styles.consentTitle}>{lang('TelegrumAiConsentTitle')}</span>
        </div>
        <p className={styles.consentText}>
          {key === 'TelegrumAiConsentChat' ? lang(key, {
            count: lang.number(pendingLog!.count), chat: chatTitle, host: engineName,
          }, { pluralValue: pendingLog!.count }) : key === 'TelegrumAiConsentTranslation'
            ? lang(key, { chat: chatTitle, host: engineName }) : lang(key, { host: engineName })}
        </p>
        <CheckboxField
          label={lang('TelegrumAiConsentRemember')}
          checked={shouldRemember}
          onChange={setShouldRemember}
        />
        <Button className={styles.wideButton} color="green" onClick={handleAllow}>
          {lang('TelegrumAiConsentAllow')}
        </Button>
      </Island>
    );
  }

  function renderResult() {
    if (failure) {
      return (
        <Island className={styles.failure}>
          <p>{lang(getAiFailureKey(failure.error))}</p>
          {Boolean(failure.message) && <p className={styles.failureDetails}>{failure.message}</p>}
          <Button isText size="smaller" color="primary" onClick={handleRun}>{lang('Retry')}</Button>
          {activeProvider && (
            <Button isText size="smaller" color="primary" onClick={handleSettingsClick}>
              {lang('TelegrumAiSettings')}
            </Button>
          )}
        </Island>
      );
    }

    if (replies && !isLoading) {
      return (
        <>
          <Island className={styles.replies}>
            {replies.map((reply) => (
              <button
                key={reply}
                type="button"
                className={styles.reply}
                disabled={!canPost}
                onClick={() => applyContent({ type: 'text', text: { text: reply } })}
              >
                <TelegrumIcon name="reply" />
                <span className={styles.replyText} dir="auto">{reply}</span>
              </button>
            ))}
          </Island>
          <IslandDescription>{lang('TelegrumAiRepliesInfo')}</IslandDescription>
        </>
      );
    }

    if (!shouldShowResult) return undefined;

    return (
      <>
        <IslandTitle>{lang('TelegrumAiResult')}</IslandTitle>
        <Island className={styles.result}>
          <AiEditorResultArea isLoading={isLoading} transitionKey={resultKey}>
            <AiEditorPreview content={result} />
          </AiEditorResultArea>
          <AiEditorCopyButton className={styles.copy} content={result} isHidden={isLoading} />
        </Island>
      </>
    );
  }

  const header = (
    <ModalHeader>
      <ModalCloseButton />
      <ModalTitle>{title}</ModalTitle>
    </ModalHeader>
  );

  const footer = (
    <ModalFooterActions className={styles.footer}>
      <Button isText size="smaller" color="primary" fluid onClick={handleClose}>{lang('Cancel')}</Button>
      {!chatTool && (
        <Button isText size="smaller" color="primary" fluid disabled={!canApply} onClick={handleApply}>
          {lang(isFromInput ? 'TelegrumAiApply' : 'TelegrumAiInsert')}
        </Button>
      )}
    </ModalFooterActions>
  );

  return (
    <Modal
      isOpen={isOpen}
      header={header}
      stickyFooter={footer}
      width="slim"
      onClose={handleClose}
    >
      {content && (
        <>
          <Island className={styles.source}>
            <AiEditorPreview content={content} />
          </Island>
          <div className={styles.tools}>
            {TEXT_TOOLS.map(({ tool, icon, titleKey }) => (
              <button
                key={tool}
                type="button"
                className={buildClassName(styles.tool, tool === textTool && styles.toolActive)}
                aria-pressed={tool === textTool}
                onClick={() => handleToolSelect(tool)}
              >
                <Icon name={icon} className={styles.toolIcon} />
                {lang(titleKey)}
              </button>
            ))}
          </div>
        </>
      )}

      {hasLanguage && (
        <div className={styles.options}>
          {chatTool === 'summary' && (
            <Select
              id="telegrum-ai-summary-count"
              label={lang('TelegrumAiSummaryCount')}
              value={String(messagesCount)}
              hasArrow
              onChange={handleCountChange}
            >
              {SUMMARY_COUNTS.map((count) => (
                <option key={count} value={count} selected={count === messagesCount}>{lang.number(count)}</option>
              ))}
            </Select>
          )}
          <Select
            id="telegrum-ai-language"
            label={lang('TelegrumAiLanguage')}
            value={languageCode}
            hasArrow
            onChange={(e) => setLanguageCode(e.currentTarget.value)}
          >
            {languages.map(({ code, name }) => (
              <option key={code} value={code} selected={code === languageCode}>{name}</option>
            ))}
          </Select>
          {!isChatTranslation && !shouldAskConsent && (
            <Button className={styles.wideButton} color="green" disabled={isLoading} onClick={handleRun}>
              {lang('TelegrumAiRunAgain')}
            </Button>
          )}
        </div>
      )}

      {textTool === 'custom' && (
        <div className={styles.options}>
          <TextArea
            label={lang('TelegrumAiCustomPrompt')}
            value={customPrompt}
            maxLength={CUSTOM_PROMPT_MAX_LENGTH}
            onChange={(e) => setCustomPrompt(e.currentTarget.value)}
          />
          {hasConsent && (
            <Button
              className={styles.wideButton}
              color="green"
              disabled={!isCustomReady || isLoading}
              onClick={handleRun}
            >
              {lang('TelegrumAiRun')}
            </Button>
          )}
        </div>
      )}

      {isChatTranslation && !canTranslateChat && (
        <Island className={styles.failure}>
          <p>{lang('TelegrumAiTranslateChatUnavailable')}</p>
          {window.telegrum && (
            <Button isText size="smaller" color="primary" onClick={handleSettingsClick}>
              {lang('TelegrumAiConnect')}
            </Button>
          )}
          <Button
            isText
            size="smaller"
            color="primary"
            onClick={() => openPremiumModal({ initialSection: 'translations' })}
          >
            {lang('TelegramPremium')}
          </Button>
        </Island>
      )}

      {shouldAskConsent || (isCustomReady && !hasConsent) ? renderConsent() : renderResult()}

      {isChatTranslation && canTranslateChat && hasConsent && (
        <Button className={styles.wideButton} color="green" onClick={handleTranslateChat}>
          {lang('TelegrumAiTranslateChat')}
        </Button>
      )}

      <IslandDescription className={styles.engine}>
        {lang(activeProvider ? 'TelegrumAiEngineProvider' : 'TelegrumAiEngineTelegram', { host: engineName })}
      </IslandDescription>
    </Modal>
  );
};

export default memo(withGlobal<OwnProps>(
  (global, { modal }): Complete<StateProps> => {
    const { chatId, threadId } = modal;
    const chat = selectChat(global, chatId);
    const topic = selectTopic(global, chatId, threadId);

    return {
      chatTitle: chat?.title || '',
      languageCode: selectTranslationLanguage(global),
      isPremium: selectIsCurrentUserPremium(global),
      canPost: chat && getCanPostInChat(chat, topic, threadId !== MAIN_THREAD_ID, selectChatFullInfo(global, chatId)),
    };
  },
)(TelegrumAiModal));
