import {
  memo, useEffect, useMemo, useState,
} from '../../../lib/teact/teact';
import { getActions, getPromiseActions, withGlobal } from '../../../global';

import type { ApiAvatarUpload, ApiBotCommand, ApiPhoto, ApiUser } from '../../../api/types';
import { ManagementProgress } from '../../../types';

import {
  getChatAvatarHash, getMainUsername, getUserFirstOrLastName,
} from '../../../global/helpers';
import { parseBotCommands } from '../../../global/helpers/botFather';
import {
  selectBot,
  selectPeerAvatarPhoto,
  selectTabState,
  selectUserFullInfo,
} from '../../../global/selectors';
import { selectCurrentLimit } from '../../../global/selectors/limits';
import { copyTextToClipboard } from '../../../util/clipboard';

import useFlag from '../../../hooks/useFlag';
import useHistoryBack from '../../../hooks/useHistoryBack';
import useLang from '../../../hooks/useLang';
import useLastCallback from '../../../hooks/useLastCallback';

import Icon from '../../common/icons/Icon';
import Island, { IslandDescription } from '../../gili/layout/Island';
import Row, { RowDividerInset, RowIcon } from '../../gili/layout/Row';
import AvatarEditable from '../../ui/AvatarEditable';
import ConfirmDialog from '../../ui/ConfirmDialog';
import FloatingActionButton from '../../ui/FloatingActionButton';
import InputText from '../../ui/InputText';
import Spinner from '../../ui/Spinner';
import TextArea from '../../ui/TextArea';

import './Management.scss';

type OwnProps = {
  userId: string;
  onClose: NoneToVoidFunction;
  isActive: boolean;
};

type StateProps = {
  userId?: string;
  user?: ApiUser;
  currentAvatarPhoto?: ApiPhoto;
  currentBio?: string;
  currentIntro?: string;
  currentCommands?: ApiBotCommand[];
  token?: string;
  progress?: ManagementProgress;
  maxBioLength: number;
};

const MAX_INTRO_LENGTH = 512;
const ERROR_NAME_MISSING = 'BotNameRequired';

const ManageBot = ({
  userId,
  user,
  currentAvatarPhoto,
  progress,
  currentBio,
  currentIntro = '',
  currentCommands,
  token,
  isActive,
  maxBioLength,
  onClose,
}: OwnProps & StateProps) => {
  const {
    setBotInfo,
    uploadProfilePhoto,
    startBotFatherConversation,
    closeMyBotsModal,
    showNotification,
  } = getActions();
  const { requestBotToken, deleteBot } = getPromiseActions();

  const [isFieldTouched, markFieldTouched, unmarkProfileTouched] = useFlag(false);
  const [isAvatarTouched, markAvatarTouched, unmarkAvatarTouched] = useFlag(false);
  const [error, setError] = useState<string | undefined>();
  const lang = useLang();

  const username = useMemo(() => (user ? getMainUsername(user) : undefined), [user]);

  useHistoryBack({
    isActive,
    onBack: onClose,
  });

  const currentName = user ? getUserFirstOrLastName(lang, user) : '';

  const [photo, setPhoto] = useState<ApiAvatarUpload | undefined>();
  const [name, setName] = useState(currentName || '');
  const [bio, setBio] = useState(currentBio || '');
  const currentCommandsText = useMemo(() => (
    currentCommands?.map(({ command, description }) => `${command} - ${description}`).join('\n') || ''
  ), [currentCommands]);
  const [intro, setIntro] = useState(currentIntro);
  const [commandsText, setCommandsText] = useState(currentCommandsText);
  const [hasCommandsError, markCommandsError, unmarkCommandsError] = useFlag();
  const [confirmation, setConfirmation] = useState<'revoke' | 'delete' | undefined>();
  const [isBotFatherBusy, markBotFatherBusy, unmarkBotFatherBusy] = useFlag();

  const currentAvatarHash = user && getChatAvatarHash(user);

  useEffect(() => {
    unmarkProfileTouched();
    unmarkAvatarTouched();
  }, [userId]);

  useEffect(() => {
    setName(currentName || '');
    setBio(currentBio || '');
  }, [currentName, currentBio, user]);

  useEffect(() => {
    setIntro(currentIntro);
  }, [currentIntro]);

  useEffect(() => {
    setCommandsText(currentCommandsText);
  }, [currentCommandsText]);

  useEffect(() => {
    setPhoto(undefined);
  }, [currentAvatarHash]);

  useEffect(() => {
    if (progress === ManagementProgress.Complete) {
      unmarkProfileTouched();
      unmarkAvatarTouched();
      setError(undefined);
    }
  }, [progress]);

  const handleNameChange = useLastCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setName(e.target.value);
    markFieldTouched();

    if (error === ERROR_NAME_MISSING) {
      setError(undefined);
    }
  });

  const handleBioChange = useLastCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setBio(e.target.value);
    markFieldTouched();
  });

  const handleIntroChange = useLastCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setIntro(e.target.value);
    markFieldTouched();
  });

  const handleCommandsChange = useLastCallback((e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setCommandsText(e.target.value);
    unmarkCommandsError();
    markFieldTouched();
  });

  const handlePhotoChange = useLastCallback((newPhoto: ApiAvatarUpload) => {
    setPhoto(newPhoto);
    markAvatarTouched();
  });

  const handleProfileSave = useLastCallback(() => {
    const trimmedName = name.trim();
    const trimmedBio = bio.trim();

    if (!trimmedName.length) {
      setError(ERROR_NAME_MISSING);
      return;
    }

    const hasNewCommands = commandsText.trim() !== currentCommandsText;
    const commands = parseBotCommands(commandsText);
    if (!commands) {
      markCommandsError();
      return;
    }

    setBotInfo({
      ...(isFieldTouched && {
        bot: user,
        name: trimmedName,
        description: trimmedBio,
        intro: intro.trim(),
        commands: hasNewCommands ? commands : undefined,
      }),
    });

    if (photo) {
      uploadProfilePhoto({
        photo,
        bot: user,
      });
    }
  });

  const handleTokenClick = useLastCallback(async () => {
    if (token) {
      copyTextToClipboard(token);
      showNotification({ message: lang('ShareLinkCopied') });
      return;
    }

    markBotFatherBusy();
    try {
      await requestBotToken({ botId: userId });
    } finally {
      unmarkBotFatherBusy();
    }
  });

  const handleConfirm = useLastCallback(async () => {
    const action = confirmation;
    setConfirmation(undefined);

    markBotFatherBusy();
    try {
      if (action === 'delete') {
        await deleteBot({ botId: userId });
      } else {
        await requestBotToken({ botId: userId, shouldRevoke: true });
      }
    } finally {
      unmarkBotFatherBusy();
    }
  });

  const handleConfirmationClose = useLastCallback(() => {
    setConfirmation(undefined);
  });

  const handleChangeSettings = useLastCallback(() => {
    closeMyBotsModal();
    startBotFatherConversation({ param: username! });
  });

  if (!user) {
    return undefined;
  }

  const isLoading = progress === ManagementProgress.InProgress;

  return (
    <div className="Management">
      <div className="custom-scroll">
        <Island>
          <AvatarEditable
            currentAvatarHash={currentAvatarHash}
            currentAvatarPhoto={currentAvatarPhoto}
            onChange={handlePhotoChange}
            title={lang('ChatSetPhotoOrVideo')}
            isLoading={isLoading}
          />
          <InputText
            id="user-name"
            label={lang('PaymentCheckoutName')}
            onChange={handleNameChange}
            value={name}
            error={error === ERROR_NAME_MISSING ? lang(ERROR_NAME_MISSING) : undefined}
            teactExperimentControlled
          />
          <TextArea
            value={bio}
            onChange={handleBioChange}
            label={lang('DescriptionPlaceholder')}
            disabled={isLoading}
            maxLength={maxBioLength}
            maxLengthIndicator={maxBioLength ? (maxBioLength - bio.length).toString() : undefined}
          />
          <TextArea
            value={intro}
            onChange={handleIntroChange}
            label={lang('BotIntro')}
            disabled={isLoading}
            maxLength={MAX_INTRO_LENGTH}
            maxLengthIndicator={(MAX_INTRO_LENGTH - intro.length).toString()}
            noReplaceNewlines
          />
          <TextArea
            value={commandsText}
            onChange={handleCommandsChange}
            label={lang('BotCommands')}
            error={hasCommandsError ? lang('BotCommandsInvalid') : undefined}
            disabled={isLoading}
            noReplaceNewlines
          />
        </Island>
        <IslandDescription>{lang('BotCommandsHint')}</IslandDescription>
        <Island>
          <Row
            before={<RowIcon name="key" />}
            title={lang('BotToken')}
            subtitle={token || lang('BotTokenShow')}
            subtitleDir={token ? 'ltr' : undefined}
            subtitleClassName={token && 'bot-token'}
            after={isBotFatherBusy ? <Spinner color="gray" /> : token && <Icon name="copy" />}
            dividerInset={RowDividerInset.IconRegular}
            disabled={isBotFatherBusy}
            ripple
            onClick={handleTokenClick}
          />
          <Row
            before={<RowIcon name="reload" />}
            title={lang('BotTokenRevoke')}
            dividerInset={RowDividerInset.IconRegular}
            disabled={isBotFatherBusy}
            ripple
            onClick={() => setConfirmation('revoke')}
          />
        </Island>
        <IslandDescription>{lang('BotTokenHint')}</IslandDescription>
        <Island>
          <Row
            before={<RowIcon name="bots" />}
            title={lang('BotMoreSettings')}
            dividerInset={RowDividerInset.IconRegular}
            ripple
            onClick={handleChangeSettings}
          />
          <Row
            before={<RowIcon name="delete" />}
            title={lang('BotDelete')}
            tone="destructive"
            dividerInset={RowDividerInset.IconRegular}
            disabled={isBotFatherBusy}
            ripple
            onClick={() => setConfirmation('delete')}
          />
        </Island>
      </div>
      <FloatingActionButton
        isShown={isFieldTouched || isAvatarTouched}
        onClick={handleProfileSave}
        disabled={isLoading}
        ariaLabel={lang('Save')}
        iconName="check"
        isLoading={isLoading}
      />
      <ConfirmDialog
        isOpen={Boolean(confirmation)}
        title={lang(confirmation === 'revoke' ? 'BotTokenRevoke' : 'BotDelete')}
        text={lang(confirmation === 'revoke' ? 'BotTokenRevokeText' : 'BotDeleteText', { bot: `@${username}` })}
        confirmLabel={lang(confirmation === 'revoke' ? 'BotTokenRevoke' : 'Delete')}
        confirmIsDestructive
        confirmHandler={handleConfirm}
        onClose={handleConfirmationClose}
      />
    </div>
  );
};

export default memo(withGlobal<OwnProps>(
  (global, { userId }): Complete<StateProps> => {
    const user = selectBot(global, userId);
    const userFullInfo = selectUserFullInfo(global, userId);
    const { management: { progress }, botToken } = selectTabState(global);
    const maxBioLength = selectCurrentLimit(global, 'aboutLength');

    return {
      userId,
      user,
      currentAvatarPhoto: selectPeerAvatarPhoto(global, userId),
      progress,
      currentBio: userFullInfo?.bio,
      currentIntro: userFullInfo?.botInfo?.description,
      currentCommands: userFullInfo?.botInfo?.commands,
      token: botToken?.botId === userId ? botToken.token : undefined,
      maxBioLength,
    };
  },
)(ManageBot));
