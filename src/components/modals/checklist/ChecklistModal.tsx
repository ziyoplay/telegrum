import {
  memo, useCallback, useEffect, useMemo, useState,
} from '../../../lib/teact/teact';
import { getActions, getGlobal, withGlobal } from '../../../global';

import type { ApiMessage, ApiUser } from '../../../api/types';
import type { GlobalState, TabState } from '../../../global/types';

import { getUserFullName } from '../../../global/helpers';
import {
  selectCanEditMessage, selectChatFullInfo, selectChatMessage, selectUser,
} from '../../../global/selectors';
import { selectCurrentLimit } from '../../../global/selectors/limits';
import buildClassName from '../../../util/buildClassName';
import { isUserId } from '../../../util/entities/ids';
import { unique } from '../../../util/iteratees';
import {
  buildChecklistText,
  CHECKLIST_MAX_DESCRIPTION_LENGTH,
  CHECKLIST_MAX_TASK_LENGTH,
  CHECKLIST_MAX_TASKS,
  CHECKLIST_MAX_TITLE_LENGTH,
  type ChecklistTask,
  cleanChecklistTaskText,
  diffChecklistTasks,
  formatDeadline,
  parseChecklistText,
} from '../../../util/telegrumChecklist/format';

import { useShallowSelector } from '../../../hooks/data/useSelector';
import useLang from '../../../hooks/useLang';
import useLastCallback from '../../../hooks/useLastCallback';
import useReorderableList from '../../../hooks/useReorderableList';

import CalendarModal from '../../common/CalendarModal';
import Icon from '../../common/icons/Icon';
import Button from '../../ui/Button';
import InputText from '../../ui/InputText';
import TextArea from '../../ui/TextArea';
import Island, { IslandDescription, IslandTitle } from '@gili/layout/Island';
import Modal, {
  ModalCloseButton, ModalFooterActions, ModalHeader, ModalTitle,
} from '@gili/modal/Modal';
import SwitchField from '@gili/templates/SwitchField';

import styles from './ChecklistModal.module.scss';

export type OwnProps = {
  modal: NonNullable<TabState['checklistModal']>;
  isOpen: boolean;
};

type StateProps = {
  message?: ApiMessage;
  canEdit?: boolean;
  maxMessageLength: number;
  currentUserId?: string;
};

type TaskRow = ChecklistTask & {
  id: number;
  sourceIndex?: number;
};

const MAX_ASSIGNEES = 200;
const MS = 1000;
const DAY = 86400 * MS;

let lastRowId = 0;

const ChecklistModal = ({
  modal, isOpen, message, canEdit, maxMessageLength, currentUserId,
}: OwnProps & StateProps) => {
  const {
    closeChecklistModal, sendChecklist, updateChecklist, sendChecklistChanges, loadFullChat, loadMoreMembers,
    showNotification,
  } = getActions();
  const { messageList, messageId } = modal;
  const { chatId } = messageList;

  const lang = useLang();

  // The list the user opened: a change that comes meanwhile must not replace what is being typed
  const [initial] = useState(() => parseChecklistText(message?.content.text));
  const [title, setTitle] = useState(initial?.title || '');
  const [description, setDescription] = useState(initial?.description || '');
  const [isShared, setIsShared] = useState(initial ? initial.isShared : !isUserId(chatId) || chatId !== currentUserId);
  const [rows, setRows] = useState<TaskRow[]>(() => withEmptyRow(
    (initial?.tasks || []).map((task, sourceIndex) => ({ ...task, id: ++lastRowId, sourceIndex })),
  ));
  const [deadlineRowId, setDeadlineRowId] = useState<number>();

  const isOwn = !messageId || canEdit;
  const canShare = chatId !== currentUserId;
  const filledRows = rows.filter(({ text }) => cleanChecklistTaskText(text));
  const deadlineRow = rows.find(({ id }) => id === deadlineRowId);

  const selectAssigneeIds = useCallback((global: GlobalState) => {
    if (isUserId(chatId)) return unique([chatId, currentUserId!]);
    return selectChatFullInfo(global, chatId)?.members?.slice(0, MAX_ASSIGNEES).map(({ userId }) => userId) || [];
  }, [chatId, currentUserId]);
  const assigneeIds = useShallowSelector(selectAssigneeIds);
  const assignees = useMemo(() => {
    const global = getGlobal();
    return assigneeIds
      .map((id) => selectUser(global, id))
      .filter((user): user is ApiUser => Boolean(user))
      .map((user) => ({ userId: user.id, name: cleanChecklistTaskText(getUserFullName(lang, user) || '') }))
      .filter(({ name }) => name);
  }, [assigneeIds, lang]);

  useEffect(() => {
    if (isUserId(chatId)) return;
    loadFullChat({ chatId });
    loadMoreMembers({ chatId });
  }, [chatId]);

  const handleReorder = useLastCallback((ids: number[]) => {
    const rowsById = new Map(rows.map((row) => [row.id, row]));
    setRows(withEmptyRow(ids.map((id) => rowsById.get(id)!)));
  });

  const {
    draggedId, getRowProps, getDragElementProps, getHandleProps, getPlaceholderStyle, getDragStyle,
  } = useReorderableList({
    itemIds: filledRows.map(({ id }) => id), withAutoscroll: true, isDisabled: !isOwn, onReorder: handleReorder,
  });

  const updateRow = useLastCallback((id: number, update: Partial<TaskRow>) => {
    setRows(withEmptyRow(rows.map((row) => (row.id === id ? { ...row, ...update } : row))));
  });

  const handleRemove = useLastCallback((id: number) => {
    setRows(withEmptyRow(rows.filter((row) => row.id !== id)));
  });

  const handleClose = useLastCallback(() => {
    closeChecklistModal();
  });

  const handleSubmit = useLastCallback(() => {
    const tasks = filledRows.map(({ id, sourceIndex, ...task }): ChecklistTask => ({
      ...task, text: cleanChecklistTaskText(task.text),
    }));

    if (!isOwn) {
      const changes = diffChecklistTasks(
        initial!.tasks, tasks, filledRows.map(({ sourceIndex }) => sourceIndex),
      );
      sendChecklistChanges({ messageList, messageId, changes });
      closeChecklistModal();
      return;
    }

    const checklist = {
      title, description, tasks, isShared: canShare && isShared,
    };
    if (buildChecklistText(checklist).text.length > maxMessageLength) {
      showNotification({ message: { key: 'ChecklistTooLong' } });
      return;
    }

    if (messageId) updateChecklist({ chatId, messageId, checklist });
    else sendChecklist({ messageList, checklist });
    closeChecklistModal();
  });

  function renderRow(row: TaskRow) {
    const isFilled = Boolean(cleanChecklistTaskText(row.text));
    const handleProps = isFilled && isOwn ? getHandleProps(row.id) : undefined;
    const hasForeignAssignee = row.assignee && !assignees.some(({ name }) => name === row.assignee!.name);

    return (
      <div
        key={row.id}
        ref={isFilled ? getRowProps(row.id).ref : undefined}
        className={styles.rowFrame}
        style={isFilled ? getPlaceholderStyle(row.id) : undefined}
      >
        <div
          ref={isFilled ? getDragElementProps(row.id).ref : undefined}
          className={buildClassName(styles.row, draggedId === row.id && styles.rowDragging)}
          style={isFilled ? getDragStyle(row.id) : undefined}
        >
          <div
            ref={handleProps?.ref}
            className={buildClassName(styles.leading, handleProps && styles.handle)}
            role={handleProps?.role}
            tabIndex={handleProps?.tabIndex}
            aria-label={handleProps ? lang('DragToSortAria') : undefined}
            onMouseDown={handleProps?.onMouseDown}
            onTouchStart={handleProps?.onTouchStart}
            onKeyDown={handleProps?.onKeyDown}
          >
            <Icon name={isFilled ? 'hamburger' : 'add'} />
          </div>
          <div className={styles.fields}>
            <InputText
              className={styles.input}
              value={row.text}
              placeholder={lang(isFilled ? 'TitleTask' : 'TitleAddTask')}
              maxLength={CHECKLIST_MAX_TASK_LENGTH}
              noMargin
              onChange={(e) => updateRow(row.id, { text: e.currentTarget.value })}
            />
            {isFilled && (
              <div className={styles.details}>
                <label className={buildClassName(styles.chip, row.assignee && styles.chipActive)}>
                  <Icon name="user" />
                  <span className={styles.chipText}>{row.assignee?.name || lang('ChecklistAssignee')}</span>
                  <select
                    className={styles.select}
                    aria-label={lang('ChecklistAssignee')}
                    value={row.assignee?.name || ''}
                    onChange={(e) => {
                      const { value } = e.currentTarget;
                      updateRow(row.id, {
                        assignee: assignees.find(({ name }) => name === value)
                          || (value ? row.assignee : undefined),
                      });
                    }}
                  >
                    <option value="">{lang('ChecklistNoAssignee')}</option>
                    {hasForeignAssignee && <option value={row.assignee!.name} selected>{row.assignee!.name}</option>}
                    {assignees.map(({ userId, name }) => (
                      <option key={userId} value={name} selected={name === row.assignee?.name}>{name}</option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  className={buildClassName(styles.chip, row.deadline && styles.chipActive)}
                  onClick={() => setDeadlineRowId(row.id)}
                >
                  <Icon name="calendar" />
                  <span className={styles.chipText}>
                    {row.deadline
                      ? formatDeadline(row.deadline)
                      : lang('ChecklistDeadline')}
                  </span>
                </button>
              </div>
            )}
          </div>
          {isFilled && (
            <Button
              round
              size="tiny"
              color="translucent"
              iconName="close"
              ariaLabel={lang('Delete')}
              onClick={() => handleRemove(row.id)}
            />
          )}
        </div>
      </div>
    );
  }

  const header = (
    <ModalHeader>
      <ModalCloseButton />
      <ModalTitle>{lang(messageId ? 'ChecklistEdit' : 'ChecklistNew')}</ModalTitle>
    </ModalHeader>
  );

  const footer = (
    <ModalFooterActions className={styles.footer}>
      <Button isText size="smaller" color="primary" fluid onClick={handleClose}>{lang('Cancel')}</Button>
      <Button
        isText
        size="smaller"
        color="primary"
        fluid
        disabled={!title.trim() || !filledRows.length}
        onClick={handleSubmit}
      >
        {lang(messageId ? 'Save' : 'Create')}
      </Button>
    </ModalFooterActions>
  );

  return (
    <Modal isOpen={isOpen} header={header} stickyFooter={footer} width="slim" noLightDismiss onClose={handleClose}>
      <div className={styles.head}>
        <InputText
          label={lang('InputTitle')}
          value={title}
          maxLength={CHECKLIST_MAX_TITLE_LENGTH}
          disabled={!isOwn}
          onChange={(e) => setTitle(e.currentTarget.value)}
        />
        <TextArea
          label={lang('ChecklistDescription')}
          value={description}
          maxLength={CHECKLIST_MAX_DESCRIPTION_LENGTH}
          disabled={!isOwn}
          noReplaceNewlines
          onChange={(e) => setDescription(e.currentTarget.value)}
        />
      </div>
      <IslandTitle>{lang('ToDoListTasksTitle')}</IslandTitle>
      <Island className={styles.list} teactFastList>{rows.map(renderRow)}</Island>
      {isOwn && canShare && (
        <Island className={styles.sharing}>
          <SwitchField label={lang('ChecklistAllowOthers')} checked={isShared} onChange={setIsShared} />
        </Island>
      )}
      <IslandDescription>
        {lang(!isOwn ? 'ChecklistOthersInfo' : isShared && canShare ? 'ChecklistSharedInfo' : 'ChecklistInfo')}
      </IslandDescription>
      <CalendarModal
        isOpen={Boolean(deadlineRow)}
        selectedAt={deadlineRow?.deadline ? deadlineRow.deadline * MS : Date.now() + DAY}
        isFutureMode
        withTimePicker
        submitButtonLabel={lang('Save')}
        secondButtonLabel={deadlineRow?.deadline ? lang('ChecklistNoDeadline') : undefined}
        onClose={() => setDeadlineRowId(undefined)}
        onSubmit={(date) => {
          updateRow(deadlineRowId!, { deadline: Math.round(date.getTime() / MS) });
          setDeadlineRowId(undefined);
        }}
        onSecondButtonClick={() => {
          updateRow(deadlineRowId!, { deadline: undefined });
          setDeadlineRowId(undefined);
        }}
      />
    </Modal>
  );
};

function withEmptyRow(rows: TaskRow[]) {
  const filled = rows.filter(({ text }, index) => text || index < rows.length - 1);
  return filled.length < CHECKLIST_MAX_TASKS && filled.at(-1)?.text !== ''
    ? [...filled, { id: ++lastRowId, text: '' }] : filled;
}

export default memo(withGlobal<OwnProps>(
  (global, { modal }): Complete<StateProps> => {
    const message = modal.messageId ? selectChatMessage(global, modal.messageList.chatId, modal.messageId) : undefined;

    return {
      message,
      canEdit: message && selectCanEditMessage(global, message),
      maxMessageLength: selectCurrentLimit(global, 'messageLength'),
      currentUserId: global.currentUserId,
    };
  },
)(ChecklistModal));
