import { memo, useEffect, useMemo, useState } from '../../../lib/teact/teact';
import { getActions, withGlobal } from '../../../global';

import type { ApiMessage } from '../../../api/types';
import type { ThreadId } from '../../../types';
import { MAIN_THREAD_ID } from '../../../api/types';

import { getCanPostInChat, getMessageLink } from '../../../global/helpers';
import {
  selectCanEditMessage, selectChat, selectChatFullInfo, selectTopic,
} from '../../../global/selectors';
import buildClassName from '../../../util/buildClassName';
import { isChannelId } from '../../../util/entities/ids';
import { getMessageKey } from '../../../util/keys/messageKey';
import { getServerTime } from '../../../util/serverTime';
import { getPendingChecklistChanges } from '../../../util/telegrumChecklist';
import {
  applyChecklistChanges, type Checklist, type ChecklistTask, formatDeadline,
} from '../../../util/telegrumChecklist/format';

import useDerivedState from '../../../hooks/useDerivedState';
import useLang from '../../../hooks/useLang';
import useLastCallback from '../../../hooks/useLastCallback';

import CalendarModal from '../../common/CalendarModal';
import Icon from '../../common/icons/Icon';
import TelegrumIcon from '../../common/TelegrumIcon';
import Button from '../../ui/Button';

import styles from './TelegrumChecklist.module.scss';

type OwnProps = {
  message: ApiMessage;
  checklist: Checklist;
  threadId: ThreadId;
  isDisabled?: boolean;
};

type StateProps = {
  currentUserId?: string;
  canEdit?: boolean;
  canPost?: boolean;
  messageLink?: string;
};

const HOUR = 3600;
const MS = 1000;

const TelegrumChecklist = ({
  message, checklist: savedChecklist, threadId, isDisabled, currentUserId, canEdit, canPost, messageLink,
}: OwnProps & StateProps) => {
  const {
    updateChecklist, sendChecklistChanges, applyReceivedChecklistChanges, openChecklistModal, sendChecklist,
    sendMessage, requestConfetti, showNotification,
  } = getActions();
  const { chatId, id: messageId } = message;

  const lang = useLang();
  const [reminderTask, setReminderTask] = useState<ChecklistTask>();

  const messageKey = getMessageKey(message);
  const pendingChanges = useDerivedState(
    () => getPendingChecklistChanges()[messageKey],
    // The signal in deps is required to subscribe to its updates
    // eslint-disable-next-line react-hooks-static-deps/exhaustive-deps
    [messageKey, getPendingChecklistChanges],
  );
  const checklist = useMemo(() => (
    pendingChanges ? applyChecklistChanges(savedChecklist, pendingChanges) : savedChecklist
  ), [savedChecklist, pendingChanges]);

  const { tasks, isShared } = checklist;
  const doneCount = tasks.filter(({ isDone }) => isDone).length;
  const canSendChanges = !message.isOutgoing && isShared && canPost && !message.forwardInfo;
  const canChange = !isDisabled && !message.isScheduled && (canEdit || canSendChanges);
  // Telegram stops accepting edits after a while, so the list goes on in a new message
  const canContinue = !isDisabled && !canEdit && message.isOutgoing && !message.isScheduled && canPost
    && Number.isInteger(messageId);
  const messageList = { chatId, threadId, type: 'thread' } as const;

  useEffect(() => {
    if (canEdit && isShared) applyReceivedChecklistChanges({ chatId, messageId });
  }, [canEdit, isShared, chatId, messageId]);

  const handleToggle = useLastCallback((index: number) => {
    const task = tasks[index];
    const isDone = !task.isDone;
    if (canEdit) {
      updateChecklist({
        chatId, messageId, checklist: { ...checklist, tasks: tasks.with(index, { ...task, isDone }) },
      });
    } else {
      sendChecklistChanges({
        messageList, messageId, changes: [{ type: isDone ? 'done' : 'undone', text: task.text }],
      });
    }
    if (isDone && doneCount + 1 === tasks.length) requestConfetti({});
  });

  const handleEdit = useLastCallback(() => {
    openChecklistModal({ messageList, messageId });
  });

  const handleContinue = useLastCallback(() => {
    sendChecklist({ messageList, checklist });
  });

  const handleReminderSubmit = useLastCallback((date: Date) => {
    const text = [`⏰ ${reminderTask!.text}`, `📋 ${checklist.title}`, messageLink].filter(Boolean).join('\n');
    sendMessage({
      messageList: { chatId: currentUserId!, threadId: MAIN_THREAD_ID, type: 'thread' },
      text,
      scheduledAt: Math.round(date.getTime() / MS),
    });
    setReminderTask(undefined);
    showNotification({ icon: 'schedule', message: { key: 'ChecklistReminderSet' } });
  });

  function getReminderDate() {
    const now = getServerTime();
    const deadline = reminderTask?.deadline;
    return (deadline && deadline - HOUR > now ? deadline - HOUR : now + HOUR) * MS;
  }

  function renderTask(task: ChecklistTask, index: number) {
    const { text, isDone, assignee, deadline } = task;
    const isOverdue = !isDone && deadline && deadline < getServerTime();
    return (
      <div key={`${index}_${text}`} className={buildClassName(styles.task, isDone && styles.done)}>
        <button
          type="button"
          role="checkbox"
          className={styles.toggle}
          aria-checked={Boolean(isDone)}
          disabled={!canChange}
          onClick={() => handleToggle(index)}
        >
          <span className={styles.checkbox}><Icon name="check" className={styles.check} /></span>
          <span className={styles.taskText} dir="auto">{text}</span>
        </button>
        {!isDone && !isDisabled && (
          <button
            type="button"
            className={styles.remind}
            aria-label={lang('ChecklistRemind')}
            title={lang('ChecklistRemind')}
            onClick={() => setReminderTask(task)}
          >
            <Icon name="schedule" />
          </button>
        )}
        {Boolean(assignee || deadline) && (
          <div className={styles.details}>
            {assignee && (
              <span className={styles.chip}>
                <Icon name="user" />
                {assignee.name}
              </span>
            )}
            {Boolean(deadline) && (
              <span className={buildClassName(styles.chip, isOverdue && styles.overdue)}>
                <Icon name="calendar" />
                {formatDeadline(deadline)}
              </span>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={buildClassName(styles.root, 'no-selection')} dir={lang.isRtl ? 'rtl' : undefined}>
      <div className={styles.header}>
        <TelegrumIcon name="task-list" className={styles.icon} />
        <div className={styles.heading}>
          <div className={styles.title} dir="auto">{checklist.title}</div>
          <div className={styles.subtitle}>
            {lang(isShared ? 'ChecklistShared' : 'ChecklistPersonal')}
          </div>
        </div>
      </div>
      {checklist.description && <div className={styles.description} dir="auto">{checklist.description}</div>}
      <div
        className={styles.progress}
        role="progressbar"
        aria-valuemin={0}
        aria-valuemax={tasks.length}
        aria-valuenow={doneCount}
      >
        <div className={styles.progressBar} style={`transform: scaleX(${doneCount / tasks.length})`} />
      </div>
      <div className={styles.count}>
        {lang('DescriptionCompletedToDoTasks', { number: doneCount, count: tasks.length })}
      </div>
      <div className={styles.tasks}>{tasks.map(renderTask)}</div>
      {canChange && (
        <Button isText size="tiny" color="primary" className={styles.action} onClick={handleEdit}>
          {lang('ChecklistEdit')}
        </Button>
      )}
      {canContinue && (
        <>
          <div className={styles.subtitle}>{lang('ChecklistEditExpired')}</div>
          <Button isText size="tiny" color="primary" className={styles.action} onClick={handleContinue}>
            {lang('ChecklistContinue')}
          </Button>
        </>
      )}
      {Boolean(pendingChanges) && <div className={styles.subtitle}>{lang('ChecklistPending')}</div>}
      <CalendarModal
        isOpen={Boolean(reminderTask)}
        selectedAt={reminderTask ? getReminderDate() : undefined}
        isFutureMode
        withTimePicker
        submitButtonLabel={lang('ChecklistRemind')}
        description={lang('ChecklistReminderInfo')}
        onClose={() => setReminderTask(undefined)}
        onSubmit={handleReminderSubmit}
      />
    </div>
  );
};

export default memo(withGlobal<OwnProps>(
  (global, { message, threadId }): Complete<StateProps> => {
    const { chatId } = message;
    const chat = selectChat(global, chatId);

    return {
      currentUserId: global.currentUserId,
      canEdit: selectCanEditMessage(global, message),
      canPost: chat && getCanPostInChat(
        chat, selectTopic(global, chatId, threadId), threadId !== MAIN_THREAD_ID, selectChatFullInfo(global, chatId),
      ),
      messageLink: chat && isChannelId(chatId) ? getMessageLink(chat, threadId, message.id) : undefined,
    };
  },
)(TelegrumChecklist));
