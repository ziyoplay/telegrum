import type { ApiFormattedText, ApiMessageEntity } from '../../api/types';
import { ApiMessageEntityTypes } from '../../api/types';

export type ChecklistAssignee = {
  name: string;
  userId?: string;
};

export type ChecklistTask = {
  text: string;
  isDone?: boolean;
  assignee?: ChecklistAssignee;
  // Seconds
  deadline?: number;
};

export type Checklist = {
  title: string;
  description: string;
  tasks: ChecklistTask[];
  isShared: boolean;
};

export type ChecklistChange =
  { type: 'done' | 'undone' | 'remove'; text: string }
  | { type: 'add'; task: ChecklistTask }
  | { type: 'edit'; text: string; task: ChecklistTask };

// Telegram keeps up to 100 entities in a message, and a task takes up to two of them
export const CHECKLIST_MAX_TASKS = 40;
export const CHECKLIST_MAX_TITLE_LENGTH = 100;
export const CHECKLIST_MAX_DESCRIPTION_LENGTH = 300;
export const CHECKLIST_MAX_TASK_LENGTH = 200;

const TITLE_MARK = '📋';
const DONE_MARK = '✅';
const UNDONE_MARK = '⬜';
const ASSIGNEE_MARK = '👤';
const DEADLINE_MARK = '📅';
const ADD_MARK = '➕';
const REMOVE_MARK = '➖';
const EDIT_MARK = '✏️';
const ARROW_MARK = '➡️';
const PRIVATE_TAG = '#checklist';
const SHARED_TAG = '#checklist_shared';
const UPDATE_TAG = '#checklist_update';

const FOOTER_REGEX = /^\d+\/\d+ (#checklist(?:_shared)?)$/;
const TASK_DETAILS_REGEX = / 👤 ([^\n👤📅]+?)(?= 📅 |$)| 📅 ([^\n👤📅]+)$/gu;
const DATE_REGEX = /^(\d{2})\.(\d{2})\.(\d{4}) (\d{2}):(\d{2})$/;
// These start the parts of a task, so its own text cannot have them
const RESERVED_MARKS_REGEX = /👤|📅|➡️/gu;

export function buildChecklistText(checklist: Checklist): ApiFormattedText {
  const builder = createTextBuilder();
  builder.add(`${TITLE_MARK} `);
  builder.add(cleanLine(checklist.title), { type: ApiMessageEntityTypes.Bold });
  const description = cleanDescription(checklist.description);
  if (description) builder.add(`\n${description}`);
  builder.add('\n');

  checklist.tasks.forEach((task) => {
    builder.add(`\n${task.isDone ? DONE_MARK : UNDONE_MARK} `);
    addTask(builder, task);
  });

  const doneCount = checklist.tasks.filter(({ isDone }) => isDone).length;
  builder.add(`\n\n${doneCount}/${checklist.tasks.length} ${checklist.isShared ? SHARED_TAG : PRIVATE_TAG}`);
  return builder.build();
}

export function parseChecklistText(formattedText?: ApiFormattedText): Checklist | undefined {
  if (!formattedText?.text.startsWith(`${TITLE_MARK} `)) return undefined;

  const lines = splitLines(formattedText.text);
  const footer = lines.at(-1)!.text.match(FOOTER_REGEX);
  if (!footer) return undefined;

  const firstTaskIndex = lines.findIndex(({ text }) => getIsTaskLine(text));
  const taskLines = lines.slice(firstTaskIndex, -1).filter(({ text }) => text);
  if (firstTaskIndex < 1 || !taskLines.every(({ text }) => getIsTaskLine(text))) return undefined;

  return {
    title: lines[0].text.slice(TITLE_MARK.length + 1),
    description: lines.slice(1, firstTaskIndex).map(({ text }) => text).join('\n').trim(),
    tasks: taskLines.map(({ text, offset }) => {
      const mark = text.startsWith(DONE_MARK) ? DONE_MARK : UNDONE_MARK;
      return {
        ...parseTask(text, mark.length + 1, offset, formattedText.entities),
        isDone: mark === DONE_MARK,
      };
    }),
    isShared: footer[1] === SHARED_TAG,
  };
}

/** Changes that a participant sends to the author, readable in any Telegram app */
export function buildChecklistChangesText(changes: ChecklistChange[]): ApiFormattedText {
  const builder = createTextBuilder();
  changes.forEach((change) => {
    switch (change.type) {
      case 'done':
        builder.add(`${DONE_MARK} ${change.text}\n`);
        break;
      case 'undone':
        builder.add(`${UNDONE_MARK} ${change.text}\n`);
        break;
      case 'remove':
        builder.add(`${REMOVE_MARK} ${change.text}\n`);
        break;
      case 'add':
        builder.add(`${ADD_MARK} `);
        addTask(builder, change.task);
        builder.add('\n');
        break;
      case 'edit':
        builder.add(`${EDIT_MARK} ${change.text} ${ARROW_MARK} `);
        addTask(builder, change.task);
        builder.add('\n');
        break;
    }
  });
  builder.add(UPDATE_TAG);
  return builder.build();
}

export function parseChecklistChanges(formattedText?: ApiFormattedText): ChecklistChange[] | undefined {
  if (!formattedText?.text.endsWith(`\n${UPDATE_TAG}`)) return undefined;

  return splitLines(formattedText.text).slice(0, -1).flatMap(({ text, offset }): ChecklistChange[] => {
    const mark = [DONE_MARK, UNDONE_MARK, REMOVE_MARK, ADD_MARK, EDIT_MARK].find((item) => text.startsWith(`${item} `));
    if (!mark) return [];

    const start = mark.length + 1;
    const rest = text.slice(start);
    if (mark === ADD_MARK) return [{ type: 'add', task: parseTask(text, start, offset, formattedText.entities) }];
    if (mark === EDIT_MARK) {
      const arrow = ` ${ARROW_MARK} `;
      const arrowIndex = rest.indexOf(arrow);
      if (arrowIndex < 0) return [];
      const taskStart = start + arrowIndex + arrow.length;
      return [{
        type: 'edit',
        text: rest.slice(0, arrowIndex),
        task: parseTask(text, taskStart, offset, formattedText.entities),
      }];
    }
    return [{ type: mark === DONE_MARK ? 'done' : mark === UNDONE_MARK ? 'undone' : 'remove', text: rest }];
  });
}

/** Tasks have no ids in the text, so a change finds its task by the text and is skipped when the task is gone */
export function applyChecklistChanges(checklist: Checklist, changes: ChecklistChange[]): Checklist {
  const tasks = [...checklist.tasks];

  changes.forEach((change) => {
    if (change.type === 'add') {
      if (tasks.length < CHECKLIST_MAX_TASKS && !tasks.some(({ text }) => text === change.task.text)) {
        tasks.push(change.task);
      }
      return;
    }

    const index = tasks.findIndex(({ text }) => text === change.text);
    if (index < 0) return;
    if (change.type === 'remove') {
      if (tasks.length > 1) tasks.splice(index, 1);
    } else if (change.type === 'edit') {
      tasks[index] = { ...change.task, isDone: tasks[index].isDone };
    } else {
      tasks[index] = { ...tasks[index], isDone: change.type === 'done' };
    }
  });

  return { ...checklist, tasks };
}

/** `sourceIndexes` says which old task each new one was made from */
export function diffChecklistTasks(
  oldTasks: ChecklistTask[], newTasks: ChecklistTask[], sourceIndexes: (number | undefined)[],
): ChecklistChange[] {
  const edited: ChecklistChange[] = [];
  const added: ChecklistChange[] = [];
  newTasks.forEach((task, index) => {
    const oldTask = oldTasks[sourceIndexes[index] ?? -1];
    if (!oldTask) {
      added.push({ type: 'add', task });
    } else if (oldTask.text !== task.text || oldTask.deadline !== task.deadline
      || oldTask.assignee?.name !== task.assignee?.name) {
      edited.push({ type: 'edit', text: oldTask.text, task });
    }
  });
  const removed = oldTasks.filter((_, index) => !sourceIndexes.includes(index))
    .map(({ text }): ChecklistChange => ({ type: 'remove', text }));

  return [...edited, ...added, ...removed];
}

/** What changed between two versions of the message */
export function diffChecklists(oldChecklist: Checklist, newChecklist: Checklist): ChecklistChange[] {
  const { tasks: oldTasks } = oldChecklist;
  const { tasks: newTasks } = newChecklist;
  const sourceIndexes = newTasks.map(({ text }) => {
    const index = oldTasks.findIndex((task) => task.text === text);
    return index < 0 ? undefined : index;
  });
  // A task that kept its place and got another text was renamed
  if (oldTasks.length === newTasks.length) {
    newTasks.forEach((_, index) => {
      if (sourceIndexes[index] === undefined && !sourceIndexes.includes(index)) sourceIndexes[index] = index;
    });
  }

  const marked = newTasks.flatMap(({ text, isDone }, index): ChecklistChange[] => {
    const oldTask = oldTasks[sourceIndexes[index] ?? -1];
    return oldTask && Boolean(oldTask.isDone) !== Boolean(isDone) ? [{ type: isDone ? 'done' : 'undone', text }] : [];
  });
  return [...diffChecklistTasks(oldTasks, newTasks, sourceIndexes), ...marked];
}

export function cleanChecklistTaskText(text: string) {
  return cleanLine(text.replace(RESERVED_MARKS_REGEX, ' '));
}

function addTask(builder: ReturnType<typeof createTextBuilder>, { text, assignee, deadline }: ChecklistTask) {
  builder.add(cleanChecklistTaskText(text));
  if (assignee) {
    builder.add(` ${ASSIGNEE_MARK} `);
    builder.add(cleanChecklistTaskText(assignee.name), assignee.userId
      ? { type: ApiMessageEntityTypes.MentionName, userId: assignee.userId } : undefined);
  }
  if (deadline) {
    builder.add(` ${DEADLINE_MARK} `);
    builder.add(formatDeadline(deadline), {
      type: ApiMessageEntityTypes.FormattedDate, date: deadline, shortDate: true, shortTime: true,
    });
  }
}

function parseTask(
  line: string, start: number, lineOffset: number, entities: ApiMessageEntity[] = [],
): ChecklistTask {
  const task: ChecklistTask = { text: line.slice(start) };
  let textEnd = line.length;

  for (const match of line.slice(start).matchAll(TASK_DETAILS_REGEX)) {
    const matchStart = start + match.index;
    textEnd = Math.min(textEnd, matchStart);
    const isInside = ({ offset }: ApiMessageEntity) => (
      offset >= lineOffset + matchStart && offset < lineOffset + matchStart + match[0].length
    );

    if (match[1]) {
      const mention = entities.find((entity) => (
        entity.type === ApiMessageEntityTypes.MentionName && isInside(entity)
      )) as Extract<ApiMessageEntity, { type: ApiMessageEntityTypes.MentionName }> | undefined;
      task.assignee = { name: match[1], userId: mention?.userId };
    } else {
      const date = entities.find((entity) => (
        entity.type === ApiMessageEntityTypes.FormattedDate && isInside(entity)
      )) as Extract<ApiMessageEntity, { type: ApiMessageEntityTypes.FormattedDate }> | undefined;
      task.deadline = date?.date || parseDeadline(match[2]);
    }
  }

  task.text = line.slice(start, textEnd);
  return task;
}

export function formatDeadline(deadline: number) {
  const date = new Date(deadline * 1000);
  const [day, month, hours, minutes] = [
    date.getDate(), date.getMonth() + 1, date.getHours(), date.getMinutes(),
  ].map((value) => String(value).padStart(2, '0'));
  return `${day}.${month}.${date.getFullYear()} ${hours}:${minutes}`;
}

function parseDeadline(text: string) {
  const match = text.match(DATE_REGEX);
  if (!match) return undefined;
  const [day, month, year, hours, minutes] = match.slice(1).map(Number);
  return new Date(year, month - 1, day, hours, minutes).getTime() / 1000;
}

function getIsTaskLine(text: string) {
  return text.startsWith(`${DONE_MARK} `) || text.startsWith(`${UNDONE_MARK} `);
}

function cleanLine(text: string) {
  return text.replace(/\s+/g, ' ').trim();
}

// A line that looks like a task would be read as one
function cleanDescription(text: string) {
  return text.split('\n').map((line) => cleanLine(line.replace(/^\s*[⬜✅]\s*/u, ''))).join('\n').trim();
}

function splitLines(text: string) {
  let offset = 0;
  return text.split('\n').map((line) => {
    const result = { text: line, offset };
    offset += line.length + 1;
    return result;
  });
}

type EntityAttributes = { type: ApiMessageEntityTypes } & Record<string, unknown>;

function createTextBuilder() {
  let text = '';
  const entities: ApiMessageEntity[] = [];
  return {
    add(part: string, entity?: EntityAttributes) {
      if (entity && part) entities.push({ ...entity, offset: text.length, length: part.length } as ApiMessageEntity);
      text += part;
    },
    build: (): ApiFormattedText => ({ text, entities }),
  };
}
