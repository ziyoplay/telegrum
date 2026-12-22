export type BotFatherMessage = {
  id: number;
  text: string;
  isOutgoing: boolean;
};

export type BotFatherTransport = {
  fetchLastMessage: () => Promise<BotFatherMessage | undefined>;
  sendMessage: (text: string, lastMessageId?: number) => Promise<unknown>;
  wait: () => Promise<void>;
};

// A function builds the message from the previous reply, and stops the dialog if it returns `undefined`
type BotFatherStep = string | ((reply: string) => string | undefined);

export type BotFatherResult = {
  isDone: boolean;
  reply?: string;
};

const MAX_POLLS = 20;
const REJECTION_REGEX = /^(sorry|invalid|that i can|you don't have|you have no|error|too many|unrecognized)/i;
const TOKEN_REGEX = /\b\d{5,}:[\w-]{30,}/;
const COMMAND_REGEX = /^\/?([a-z0-9_]{1,32})\s*[-–—]\s*(\S.{0,255})$/;

export const BOT_FATHER_TOKEN_REPLY = TOKEN_REGEX;
export const BOT_FATHER_COMMANDS_REPLY = /success|updated/i;
export const BOT_FATHER_DELETED_REPLY = /\b(done|gone|deleted)\b/i;
export const BOT_FATHER_DELETE_CONFIRMATION = 'Yes, I am totally sure.';

// shortcut: relies on the English replies of BotFather, switch to API methods once Telegram opens them to users
export async function runBotFatherDialog(
  transport: BotFatherTransport, steps: BotFatherStep[], expectedReply: RegExp,
): Promise<BotFatherResult> {
  let lastId = (await transport.fetchLastMessage())?.id;
  let reply = '';

  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    const text = typeof step === 'function' ? step(reply) : step;
    if (text === undefined) return cancel();

    await transport.sendMessage(text, lastId);
    const message = await waitForReply(transport, lastId);
    if (!message) {
      reply = '';
      return cancel();
    }

    lastId = message.id;
    reply = message.text;

    if (i < steps.length - 1 && REJECTION_REGEX.test(reply)) return cancel();
  }

  return expectedReply.test(reply) ? { isDone: true, reply } : cancel();

  // Otherwise BotFather would take the next message of the user as an answer
  async function cancel(): Promise<BotFatherResult> {
    await transport.sendMessage('/cancel', lastId);
    return { isDone: false, reply: reply || undefined };
  }
}

async function waitForReply(transport: BotFatherTransport, lastId = 0) {
  for (let i = 0; i < MAX_POLLS; i++) {
    await transport.wait();
    const message = await transport.fetchLastMessage();
    if (message && !message.isOutgoing && message.id > lastId) return message;
  }

  return undefined;
}

export function parseBotToken(text?: string) {
  return text?.match(TOKEN_REGEX)?.[0];
}

export function getDeleteConfirmation(username: string) {
  return (reply: string) => (
    new RegExp(`@${username}\\b`, 'i').test(reply) && reply.includes(BOT_FATHER_DELETE_CONFIRMATION)
      ? BOT_FATHER_DELETE_CONFIRMATION : undefined
  );
}

// Returns `undefined` if any line is not a valid `command - description` pair
export function parseBotCommands(text: string) {
  const lines = text.split('\n').map((line) => line.trim()).filter(Boolean);
  const matches = lines.map((line) => line.match(COMMAND_REGEX));
  if (matches.some((match) => !match)) return undefined;

  return matches.map((match) => ({ command: match![1], description: match![2] }));
}
