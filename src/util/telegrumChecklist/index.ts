import { getGlobal } from '../../global';

import type { ApiMessage } from '../../api/types';

import { getMessageKey, type MessageKey } from '../keys/messageKey';
import { createSignal } from '../signals';
import { type ChecklistChange, parseChecklistChanges } from './format';

const STORAGE_KEY = 'telegrumChecklists';

// Changes the user sent to the author, shown on the card until the author's app edits the message
const [getPendingChecklistChanges, setPendingChecklistChanges] = createSignal<Record<MessageKey, ChecklistChange[]>>(
  {},
);

export { getPendingChecklistChanges };

export function addPendingChecklistChanges(message: ApiMessage, changes: ChecklistChange[]) {
  const key = getMessageKey(message);
  const pending = getPendingChecklistChanges();
  setPendingChecklistChanges({ ...pending, [key]: [...(pending[key] || []), ...changes] });
}

export function clearPendingChecklistChanges(message: ApiMessage) {
  const { [getMessageKey(message)]: removed, ...rest } = getPendingChecklistChanges();
  if (removed) setPendingChecklistChanges(rest);
}

/** Changes that others sent in reply to the checklist and that this app has not applied yet */
export function takeNewChecklistChanges(message: ApiMessage, messagesById: Record<number, ApiMessage>) {
  const { currentUserId } = getGlobal();
  const key = `${currentUserId}_${getMessageKey(message)}`;
  const lastAppliedIds = readLastAppliedIds();
  const lastAppliedId = lastAppliedIds[key] || message.id;

  const updates = Object.values(messagesById)
    .filter(({ id, replyInfo, isOutgoing, forwardInfo }) => (
      id > lastAppliedId && Number.isInteger(id) && !isOutgoing && !forwardInfo
      && replyInfo?.type === 'message' && replyInfo.replyToMsgId === message.id
    ))
    .sort((a, b) => a.id - b.id)
    .map(({ id, content }) => ({ id, changes: parseChecklistChanges(content.text) || [] }))
    .filter(({ changes }) => changes.length);
  if (!updates.length) return [];

  localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...lastAppliedIds, [key]: updates.at(-1)!.id }));
  return updates.flatMap(({ changes }) => changes);
}

function readLastAppliedIds(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
  } catch {
    return {};
  }
}
