import { memo, useState } from '../../../lib/teact/teact';
import { getActions, getGlobal } from '../../../global';

import {
  isChatArchived, isChatBasicGroup,
} from '../../../global/helpers';
import { selectChat } from '../../../global/selectors';
import buildClassName from '../../../util/buildClassName';
import { getChatListSelection, setChatListSelection } from '../../../util/chatListSelection';
import { isUserId } from '../../../util/entities/ids';

import useDerivedState from '../../../hooks/useDerivedState';
import useLang from '../../../hooks/useLang';
import useLastCallback from '../../../hooks/useLastCallback';

import ConfirmDialog from '../../ui/ConfirmDialog';

import styles from './PhoneTabBar.module.scss';

/** What can be done with the chats picked through "Edit". It takes the place of the tab bar */
const PhoneSelectionBar = () => {
  const {
    markChatMessagesRead, toggleChatArchived, deleteHistory, deleteChatUser, leaveChannel,
  } = getActions();

  const lang = useLang();
  // eslint-disable-next-line react-hooks-static-deps/exhaustive-deps -- a signal has to be listed
  const count = useDerivedState(() => getChatListSelection()?.length || 0, [getChatListSelection]);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);

  const forEachPicked = useLastCallback((callback: (chatId: string) => void) => {
    const chatIds = getChatListSelection() || [];
    setChatListSelection(undefined);
    chatIds.forEach(callback);
  });

  const handleRead = useLastCallback(() => {
    forEachPicked((id) => markChatMessagesRead({ id }));
  });

  const handleArchive = useLastCallback(() => {
    forEachPicked((id) => {
      const chat = selectChat(getGlobal(), id);
      if (chat && !isChatArchived(chat)) toggleChatArchived({ id });
    });
  });

  // Does for each chat what the last button of `DeleteChatModal` does, on the user's side only
  const handleDelete = useLastCallback(() => {
    setIsDeleteOpen(false);
    forEachPicked((chatId) => {
      const global = getGlobal();
      const chat = selectChat(global, chatId);
      if (!chat) return;

      if (isUserId(chatId)) {
        deleteHistory({ chatId, shouldDeleteForAll: false });
      } else if (isChatBasicGroup(chat)) {
        deleteHistory({ chatId, shouldDeleteForAll: false });
        deleteChatUser({ chatId, userId: global.currentUserId! });
      } else {
        leaveChannel({ chatId });
      }
    });
  });

  return (
    <div className={styles.root}>
      <div className={buildClassName(styles.bar, styles.actions)}>
        <button type="button" disabled={!count} onClick={handleRead}>{lang('PhoneRead')}</button>
        <button type="button" disabled={!count} onClick={handleArchive}>{lang('Archive')}</button>
        <button type="button" disabled={!count} onClick={() => setIsDeleteOpen(true)}>{lang('Delete')}</button>
      </div>
      <ConfirmDialog
        isOpen={isDeleteOpen}
        title={lang('PhoneDeleteChatsTitle')}
        text={lang('PhoneDeleteChatsText')}
        confirmLabel={lang('Delete')}
        confirmIsDestructive
        confirmHandler={handleDelete}
        onClose={() => setIsDeleteOpen(false)}
      />
    </div>
  );
};

export default memo(PhoneSelectionBar);
