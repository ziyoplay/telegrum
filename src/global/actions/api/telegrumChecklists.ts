import type { ActionReturnType } from '../../types';

import { getCurrentTabId } from '../../../util/establishMultitabRole';
import {
  addPendingChecklistChanges, takeNewChecklistChanges,
} from '../../../util/telegrumChecklist';
import {
  applyChecklistChanges, buildChecklistChangesText, buildChecklistText, parseChecklistText,
} from '../../../util/telegrumChecklist/format';
import { callApi } from '../../../api/gramjs';
import { addActionHandler, setGlobal } from '../../index';
import { updateChatMessage } from '../../reducers';
import { selectCanEditMessage, selectChat, selectChatMessage, selectChatMessages } from '../../selectors';

addActionHandler('sendChecklist', (global, actions, payload): ActionReturnType => {
  const { messageList, checklist, tabId = getCurrentTabId() } = payload;

  actions.sendMessage({ messageList, ...buildChecklistText(checklist), tabId });
});

addActionHandler('updateChecklist', (global, actions, payload): ActionReturnType => {
  const { chatId, messageId, checklist } = payload;

  const chat = selectChat(global, chatId);
  const message = selectChatMessage(global, chatId, messageId);
  if (!chat || !message || !selectCanEditMessage(global, message)) return;

  const text = buildChecklistText(checklist);
  if (text.text === message.content.text?.text) return;

  // The next change must start from this one, and the answer of the server comes later
  global = updateChatMessage(global, chatId, messageId, { content: { ...message.content, text } });
  setGlobal(global);
  void callApi('editMessage', {
    chat, message, text: text.text, entities: text.entities, noWebPage: true, isAppliedLocally: true,
  });
});

addActionHandler('sendChecklistChanges', (global, actions, payload): ActionReturnType => {
  const {
    messageList, messageId, changes, tabId = getCurrentTabId(),
  } = payload;

  const message = selectChatMessage(global, messageList.chatId, messageId);
  if (!message || !changes.length) return;

  addPendingChecklistChanges(message, changes);
  actions.sendMessage({
    messageList, ...buildChecklistChangesText(changes), replyToMsgId: messageId, tabId,
  });
});

addActionHandler('applyReceivedChecklistChanges', (global, actions, payload): ActionReturnType => {
  const { chatId, messageId } = payload;

  const message = selectChatMessage(global, chatId, messageId);
  const checklist = parseChecklistText(message?.content.text);
  if (!message?.isOutgoing || !checklist?.isShared || !selectCanEditMessage(global, message)) return;

  const changes = takeNewChecklistChanges(message, selectChatMessages(global, chatId) || {});
  if (!changes.length) return;

  actions.updateChecklist({ chatId, messageId, checklist: applyChecklistChanges(checklist, changes) });
});
