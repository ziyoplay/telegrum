import type { TeactNode } from '../../../lib/teact/teact';
import { memo } from '../../../lib/teact/teact';
import { getActions } from '../../../global';

import { LeftColumnContent } from '../../../types';

import buildClassName from '../../../util/buildClassName';
import { getChatListSelection, setChatListSelection } from '../../../util/chatListSelection';

import useDerivedState from '../../../hooks/useDerivedState';
import useLang from '../../../hooks/useLang';
import useLastCallback from '../../../hooks/useLastCallback';

import Button from '../../ui/Button';

import styles from './PhoneHeader.module.scss';

type OwnProps = {
  content: LeftColumnContent;
  // Shown in place of the title while there is no connection
  statusText?: string;
  isMissedCallsOnly?: boolean;
  onMissedCallsOnlyChange?: (isMissedCallsOnly: boolean) => void;
  children?: TeactNode;
};

/** The title row of a tab screen, as in Telegram for iPhone */
const PhoneHeader = ({
  content, statusText, isMissedCallsOnly, onMissedCallsOnlyChange, children,
}: OwnProps) => {
  const { openNewContactDialog } = getActions();

  const lang = useLang();
  // eslint-disable-next-line react-hooks-static-deps/exhaustive-deps -- a signal has to be listed
  const isSelecting = useDerivedState(() => Boolean(getChatListSelection()), [getChatListSelection]);

  const isChatList = content === LeftColumnContent.ChatList;
  const isCalls = content === LeftColumnContent.Calls;
  const isHidden = content === LeftColumnContent.GlobalSearch;

  const handleEditClick = useLastCallback(() => {
    setChatListSelection(isSelecting ? undefined : []);
  });

  return (
    <div className={buildClassName(styles.root, isHidden && styles.hidden)} data-testid="phone-header">
      <div className={styles.side}>
        {isChatList && (
          <Button
            isText
            noForcedUpperCase
            className={buildClassName(styles.capsule, 'phone-glass-press')}
            onClick={handleEditClick}
            testId="phone-edit"
          >
            {lang(isSelecting ? 'Done' : 'Edit')}
          </Button>
        )}
      </div>
      {isCalls && !statusText ? (
        <div className={styles.segments} role="tablist">
          {[false, true].map((isMissed) => (
            <div
              key={String(isMissed)}
              className={buildClassName(styles.segment, isMissed === Boolean(isMissedCallsOnly) && styles.active)}
              role="tab"
              tabIndex={0}
              aria-selected={isMissed === Boolean(isMissedCallsOnly)}
              onClick={() => onMissedCallsOnlyChange?.(isMissed)}
            >
              {lang(isMissed ? 'PhoneCallsMissed' : 'FilterAllChatsShort')}
            </div>
          ))}
        </div>
      ) : (
        <div className={styles.title} dir="auto">
          <span className={styles.titleText}>
            {statusText || lang(content === LeftColumnContent.Contacts ? 'Contacts' : isCalls ? 'Calls' : 'Chats')}
          </span>
          {children}
        </div>
      )}
      <div className={buildClassName(styles.side, styles.right)}>
        {content === LeftColumnContent.Contacts && (
          <Button
            round
            className={buildClassName(styles.round, 'phone-glass-press')}
            color="translucent"
            iconName="add"
            ariaLabel={lang('CreateNewContact')}
            onClick={() => openNewContactDialog()}
          />
        )}
      </div>
    </div>
  );
};

export default memo(PhoneHeader);
