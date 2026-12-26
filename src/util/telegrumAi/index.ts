import { getGlobal } from '../../global';

import type { ApiChat, ApiFormattedText, ApiMessage, ApiMessageEntity, ApiPeer } from '../../api/types';
import type { AiEditorContent, AiEditorResult } from '../../global/types';
import type { ThreadId } from '../../types';
import type { RegularLangKey } from '../../types/language';

import { getIsSavedDialog, getMessageTextWithFallback, hasMessageText } from '../../global/helpers';
import { getPeerTitle } from '../../global/helpers/peers';
import { selectChat, selectIsMessageProtected } from '../../global/selectors';
import { selectCurrentLimit } from '../../global/selectors/limits';
import { callApi } from '../../api/gramjs';
import { getRichInputAsFormatted } from '../../components/ui/textInput/richText';
import { getTranslationFn } from '../localization';
import { createSignal } from '../signals';
import { addEntityMarks, parseEntityMarks } from './entityMarks';
import {
  buildRepliesPrompt, buildSummaryPrompt, buildSystemPrompt, buildTextPrompt, buildTranslatePrompt, joinInstructions,
  parseReplies, parseTranslations, type TelegrumAiTextTool,
} from './prompts';

export type TelegrumAiFailure = {
  error: TelegrumAiError | 'floodPremium' | 'telegram' | 'noText';
  // What the provider said
  message?: string;
};

const FAILURE_KEYS: Record<TelegrumAiFailure['error'], RegularLangKey> = {
  address: 'TelegrumAiErrorAddress',
  auth: 'TelegrumAiErrorAuth',
  storage: 'TelegrumAiErrorStorage',
  settings: 'TelegrumAiErrorSettings',
  limit: 'TelegrumAiErrorLimit',
  network: 'TelegrumAiErrorNetwork',
  refusal: 'TelegrumAiErrorRefusal',
  cutoff: 'TelegrumAiErrorCutoff',
  provider: 'TelegrumAiErrorProvider',
  floodPremium: 'TelegrumAiErrorTelegramLimit',
  telegram: 'TelegrumAiErrorTelegram',
  noText: 'TelegrumAiErrorNoText',
};

type TextResponse = { text: ApiFormattedText; error?: undefined } | TelegrumAiFailure;
type LocalSettings = {
  instructions: string;
  // Chats whose messages the user allowed to send to the provider, by the account and the host of the provider
  allowedChatIds: Record<string, string[]>;
};
export type ChatLog = { text: string; count: number };

const STORAGE_KEY = 'telegrumAi';
const MESSAGES_PER_REQUEST = 100;
const PROVIDER_LOG_LENGTH = 100000;
export const MAX_INSTRUCTIONS_LENGTH = 500;

const [getAiProvider, setAiProvider] = createSignal<TelegrumAiSettings | undefined>();
const [getAiLocalSettings, setAiLocalSettings] = createSignal<LocalSettings>(readLocalSettings());

export { getAiProvider, setAiProvider, getAiLocalSettings };

export async function initTelegrumAi() {
  if (window.telegrum) setAiProvider(await window.telegrum.getAiSettings());
}

export function getAiFailureKey(error: TelegrumAiFailure['error']) {
  return FAILURE_KEYS[error];
}

/** The provider the user connected, once a model is chosen. Otherwise the AI of Telegram does the work */
export function getActiveAiProvider() {
  const provider = getAiProvider();
  return provider?.model ? provider : undefined;
}

export function setAiInstructions(instructions: string) {
  storeLocalSettings({ ...readLocalSettings(), instructions });
}

export function getIsChatAllowedForAi(chatId: string) {
  return Boolean(getAiLocalSettings().allowedChatIds[buildConsentKey()]?.includes(chatId));
}

export function allowChatForAi(chatId: string) {
  const { allowedChatIds, ...rest } = readLocalSettings();
  const key = buildConsentKey();
  storeLocalSettings({
    ...rest, allowedChatIds: { ...allowedChatIds, [key]: [...(allowedChatIds[key] || []), chatId] },
  });
}

export function revokeAiChats() {
  storeLocalSettings({ ...readLocalSettings(), allowedChatIds: {} });
}

export async function runAiTextTool({
  content, tool, languageCode, customPrompt,
}: {
  content: AiEditorContent;
  tool: TelegrumAiTextTool;
  languageCode: string;
  customPrompt?: string;
}): Promise<{ result: AiEditorResult; error?: undefined } | TelegrumAiFailure> {
  const isTranslation = tool === 'translate';
  const { instructions } = getAiLocalSettings();

  if (!getActiveAiProvider()) {
    const isPlain = isTranslation || tool === 'fix';
    const options = {
      shouldProofread: tool === 'fix' || undefined,
      translateToLang: isTranslation ? languageCode : undefined,
      tone: isPlain ? undefined : buildTone(joinInstructions(
        buildTextPrompt(tool, customPrompt), instructions, getGlobal().appConfig.aiComposeTonePromptLengthMax,
      )),
    };
    if (content.type === 'rich') {
      const response = await callApi('composeRichMessageWithAI', { ...options, text: content.richMessage });
      return response?.result ? { result: { type: 'rich', richMessage: response.result } }
        : { error: response?.error === 'floodPremium' ? 'floodPremium' : 'telegram' };
    }
    const response = await callApi('composeMessageWithAI', { ...options, text: content.text });
    return response?.result
      ? { result: { type: 'text', text: response.result.resultText, diffText: response.result.diffText } }
      : { error: response?.error === 'floodPremium' ? 'floodPremium' : 'telegram' };
  }

  const source = content.type === 'text' ? content.text
    : getRichInputAsFormatted(content.richMessage, { isApproximate: true });
  if (!source?.text.trim()) return { error: 'noText' };

  const task = isTranslation
    ? buildTranslatePrompt(getEnglishLanguageName(languageCode)) : buildTextPrompt(tool, customPrompt);
  const response = await askProvider(
    joinInstructions(task, tool === 'fix' || isTranslation ? '' : instructions),
    addEntityMarks(source),
    source.entities,
  );
  return response.error ? response : { result: { type: 'text', text: response.text } };
}

export async function summarizeChatLog(log: string, languageCode: string) {
  return askAnyEngine(buildSummaryPrompt(getEnglishLanguageName(languageCode)), log);
}

export async function suggestReplies(
  log: string,
): Promise<{ replies: string[]; error?: undefined } | TelegrumAiFailure> {
  const response = await askAnyEngine(buildRepliesPrompt(), log);
  if (response.error) return response;
  const replies = parseReplies(response.text.text);
  return replies.length ? { replies } : { error: 'telegram' };
}

export async function translateTextsWithProvider(
  texts: ApiFormattedText[], languageCode: string,
): Promise<{ texts: ApiFormattedText[]; error?: undefined } | TelegrumAiFailure> {
  const translatePrompt = buildTranslatePrompt(getEnglishLanguageName(languageCode));
  const task = `The text is a JSON list of chat messages. ${translatePrompt} `
    + 'Answer with a JSON list of the same length and order, one translated string for each message.';
  const response = await window.telegrum!.completeWithAi({
    system: buildSystemPrompt(task),
    text: wrapText(JSON.stringify(texts.map(addEntityMarks))),
  });
  if (!response.text) return { error: response.error || 'provider', message: response.message };

  const translations = parseTranslations(response.text, texts.length);
  if (!translations) return { error: 'provider' };
  return { texts: translations.map((text, index) => parseEntityMarks(text, texts[index].entities)) };
}

/** Collects the last messages of the chat, asking Telegram for the ones that are not loaded yet */
export async function buildChatLog(chatId: string, threadId: ThreadId, limit: number): Promise<ChatLog> {
  const global = getGlobal();
  const chat = selectChat(global, chatId)!;
  const isSavedDialog = getIsSavedDialog(chatId, threadId, global.currentUserId);
  const historyChat = isSavedDialog ? selectChat(global, String(threadId)) || chat : chat;
  const messages: ApiMessage[] = [];
  const peers = new Map<string, ApiPeer>();

  while (messages.length < limit) {
    const requestLimit = Math.min(limit - messages.length, MESSAGES_PER_REQUEST);
    const result = await callApi('fetchMessages', {
      chat: historyChat, threadId, isSavedDialog, offsetId: messages.at(-1)?.id, limit: requestLimit,
    });
    if (!result?.messages.length) break;

    [...result.users, ...result.chats].forEach((peer) => peers.set(peer.id, peer));
    messages.push(...result.messages);
    if (result.messages.length < requestLimit) break;
  }

  return formatChatLog(chat, messages, peers);
}

function formatChatLog(chat: ApiChat, messages: ApiMessage[], peers: Map<string, ApiPeer>): ChatLog {
  const global = getGlobal();
  const lang = getTranslationFn();
  // The newest messages matter most when not all of them fit
  let spaceLeft = getActiveAiProvider() ? PROVIDER_LOG_LENGTH : selectCurrentLimit(global, 'messageLength');
  const lines: string[] = [];

  for (const message of messages) {
    if (!hasMessageText(message) || selectIsMessageProtected(global, message)) continue;

    const sender = peers.get(message.senderId || message.chatId);
    const name = message.isOutgoing ? 'Me' : getPeerTitle(lang, sender || chat);
    const line = `${name}: ${getMessageTextWithFallback(lang, message)!.text}`;
    if (line.length >= spaceLeft) break;
    spaceLeft -= line.length + 1;
    lines.unshift(line);
  }

  return { text: lines.join('\n'), count: lines.length };
}

async function askAnyEngine(prompt: string, text: string): Promise<TextResponse> {
  const { instructions } = getAiLocalSettings();
  if (getActiveAiProvider()) return askProvider(joinInstructions(prompt, instructions), text);

  const response = await callApi('composeMessageWithAI', {
    text: { text },
    tone: buildTone(joinInstructions(prompt, instructions, getGlobal().appConfig.aiComposeTonePromptLengthMax)),
  });
  return response?.result ? { text: response.result.resultText }
    : { error: response?.error === 'floodPremium' ? 'floodPremium' : 'telegram' };
}

async function askProvider(task: string, text: string, entities?: ApiMessageEntity[]): Promise<TextResponse> {
  const response = await window.telegrum!.completeWithAi({ system: buildSystemPrompt(task), text: wrapText(text) });
  if (!response.text) return { error: response.error || 'provider', message: response.message };
  return { text: parseEntityMarks(response.text, entities) };
}

function wrapText(text: string) {
  return `<text>\n${text}\n</text>`;
}

function buildTone(customPrompt: string) {
  return { type: 'singleUse' as const, customPrompt };
}

function getEnglishLanguageName(languageCode: string) {
  return new Intl.DisplayNames(['en'], { type: 'language' }).of(languageCode) || languageCode;
}

function buildConsentKey() {
  return `${getGlobal().currentUserId}@${getAiProvider()?.host}`;
}

function storeLocalSettings(settings: LocalSettings) {
  setAiLocalSettings(settings);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

function readLocalSettings(): LocalSettings {
  const empty = { instructions: '', allowedChatIds: {} };
  try {
    return { ...empty, ...JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}') };
  } catch {
    return empty;
  }
}
