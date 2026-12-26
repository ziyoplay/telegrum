import { createSignal } from './signals';

/** Chats picked with "Edit" in the chat list of the phone layout, or `undefined` while nothing is being picked */
export const [getChatListSelection, setChatListSelection] = createSignal<string[] | undefined>();

export function toggleChatListSelection(chatId: string) {
  const selection = getChatListSelection() || [];

  setChatListSelection(
    selection.includes(chatId) ? selection.filter((id) => id !== chatId) : [...selection, chatId],
  );
}
