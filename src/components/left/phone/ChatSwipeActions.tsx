import { memo } from '../../../lib/teact/teact';

import type { IconName } from '../../../types/icons';
import type { LangFn } from '../../../util/localization';
import type { MenuItemContextAction } from '../../ui/ListItem';
import type { SwipeSide } from './useChatSwipeActions';

import buildClassName from '../../../util/buildClassName';

import Icon from '../../common/icons/Icon';

import './ChatSwipeActions.scss';

type ChatSwipeAction = {
  name: string;
  icon: IconName;
  title: string;
  handler: NoneToVoidFunction;
};

type OwnProps = {
  side: SwipeSide;
  actions?: ChatSwipeAction[];
};

const ChatSwipeActions = ({ side, actions }: OwnProps) => {
  return (
    <div className={buildClassName('chat-swipe-actions', `on-${side}`)}>
      {actions?.map(({
        name, icon, title, handler,
      }) => (
        <div key={name} className={`chat-swipe-action action-${name}`} role="button" tabIndex={0} onClick={handler}>
          <Icon name={icon} />
          <span className="chat-swipe-title">{title}</span>
        </div>
      ))}
    </div>
  );
};

/** The same actions as in the menu of the chat, in the order of Telegram for iPhone */
export function getChatSwipeActions(
  lang: LangFn, contextActions: MenuItemContextAction[] | undefined, isArchived: boolean,
): Record<SwipeSide, ChatSwipeAction[]> | undefined {
  if (!contextActions) return undefined;

  const pick = (icon: IconName, name: string, title: string): ChatSwipeAction | undefined => {
    const action = contextActions.find((current) => 'icon' in current && current.icon === icon);
    if (!action || !('handler' in action) || !action.handler) return undefined;

    return {
      icon, name, title, handler: action.handler,
    };
  };

  return {
    // A swipe to the right leaves the archive
    left: isArchived ? [] : [
      pick('readchats', 'read', lang('PhoneRead')),
      pick('unread', 'unread', lang('PhoneUnread')),
      pick('pin', 'pin', lang('PhonePin')),
      pick('unpin', 'pin', lang('PhoneUnpin')),
    ].filter(Boolean),
    right: [
      pick('mute', 'mute', lang('ChatsMute')),
      pick('unmute', 'mute', lang('ChatsUnmute')),
      pick('delete', 'delete', lang('Delete')),
      pick('archive', 'archive', lang('Archive')),
      pick('unarchive', 'archive', lang('Unarchive')),
    ].filter(Boolean),
  };
}

export default memo(ChatSwipeActions);
