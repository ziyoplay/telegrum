import { describe, expect, test } from 'vitest';

import {
  BOT_FATHER_DELETED_REPLY, BOT_FATHER_TOKEN_REPLY, getDeleteConfirmation, parseBotCommands, parseBotToken,
  runBotFatherDialog,
} from './botFather';

const TOKEN = `1234567890:${'A'.repeat(35)}`;

function createTransport(replies: Record<string, string>) {
  const sent: string[] = [];
  let id = 10;
  let last = { id, text: 'Old reply', isOutgoing: false };

  return {
    sent,
    transport: {
      fetchLastMessage: () => Promise.resolve(last),
      sendMessage: (text: string) => {
        sent.push(text);
        last = { id: ++id, text, isOutgoing: true };
        return Promise.resolve();
      },
      wait: () => {
        const reply = last.isOutgoing ? replies[last.text] : undefined;
        if (reply) last = { id: ++id, text: reply, isOutgoing: false };
        return Promise.resolve();
      },
    },
  };
}

describe('runBotFatherDialog', () => {
  test('creates a bot and finds its token', async () => {
    const { transport, sent } = createTransport({
      '/newbot': 'Alright, a new bot. How are we going to call it?',
      'My Bot': 'Good. Now let\'s choose a username for your bot.',
      my_bot: `Done! Congratulations on your new bot.\n\nUse this token:\n${TOKEN}\nKeep it secure.`,
    });
    const result = await runBotFatherDialog(transport, ['/newbot', 'My Bot', 'my_bot'], BOT_FATHER_TOKEN_REPLY);

    expect(result.isDone).toBe(true);
    expect(parseBotToken(result.reply)).toBe(TOKEN);
    expect(sent).toEqual(['/newbot', 'My Bot', 'my_bot']);
  });

  test('stops at a refusal and leaves no unfinished command', async () => {
    const { transport, sent } = createTransport({ '/newbot': 'Sorry, too many attempts. Please try again later.' });
    const result = await runBotFatherDialog(transport, ['/newbot', 'My Bot', 'my_bot'], BOT_FATHER_TOKEN_REPLY);

    expect(result).toEqual({ isDone: false, reply: 'Sorry, too many attempts. Please try again later.' });
    expect(sent).toEqual(['/newbot', '/cancel']);
  });

  test('ignores old replies when there is no answer', async () => {
    const { transport } = createTransport({});
    expect(await runBotFatherDialog(transport, ['/token'], BOT_FATHER_TOKEN_REPLY)).toEqual({ isDone: false });
  });

  test('confirms deletion only of the requested bot', async () => {
    const replies = {
      '/deletebot': 'Choose a bot to delete.',
      '@my_bot': 'OK, you selected @my_bot2bot. Send \'Yes, I am totally sure.\' to confirm.',
      'Yes, I am totally sure.': 'Done! The bot is gone.',
    };
    const steps = ['/deletebot', '@my_bot', getDeleteConfirmation('my_bot')];

    const wrong = createTransport(replies);
    expect((await runBotFatherDialog(wrong.transport, steps, BOT_FATHER_DELETED_REPLY)).isDone).toBe(false);
    expect(wrong.sent).toEqual(['/deletebot', '@my_bot', '/cancel']);

    const right = createTransport({ ...replies, '@my_bot': replies['@my_bot'].replace('my_bot2bot', 'My_Bot') });
    expect((await runBotFatherDialog(right.transport, steps, BOT_FATHER_DELETED_REPLY)).isDone).toBe(true);
  });
});

test('parseBotCommands', () => {
  expect(parseBotCommands('/start - Start the bot\n\nhelp — Get help')).toEqual([
    { command: 'start', description: 'Start the bot' },
    { command: 'help', description: 'Get help' },
  ]);
  expect(parseBotCommands('')).toEqual([]);
  expect(parseBotCommands('start')).toBeUndefined();
});
