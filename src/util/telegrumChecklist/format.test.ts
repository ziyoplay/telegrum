import { describe, expect, it } from 'vitest';

import {
  applyChecklistChanges, buildChecklistChangesText, buildChecklistText, type Checklist, diffChecklists,
  parseChecklistChanges, parseChecklistText,
} from './format';

const DEADLINE = 1798200000;
const CHECKLIST: Checklist = {
  title: 'Trip 😀',
  description: 'Before\nFriday',
  isShared: true,
  tasks: [
    { text: 'Buy tickets', isDone: true, assignee: { name: 'Ali 😀', userId: '42' }, deadline: DEADLINE },
    { text: 'Pack', isDone: false },
    { text: 'Call', isDone: false, deadline: DEADLINE },
  ],
};

describe('checklist text', () => {
  it('survives the way to the text and back', () => {
    expect(parseChecklistText(buildChecklistText(CHECKLIST))).toEqual(CHECKLIST);
  });

  it('reads the assignee and the deadline when Telegram dropped the entities', () => {
    const { text } = buildChecklistText(CHECKLIST);
    const [task] = parseChecklistText({ text })!.tasks;
    expect(task.assignee).toEqual({ name: 'Ali 😀', userId: undefined });
    expect(task.deadline).toBe(DEADLINE);
  });

  it('keeps marks in user text from breaking the format', () => {
    const parsed = parseChecklistText(buildChecklistText({
      ...CHECKLIST, description: '⬜ not a task', tasks: [{ text: 'a 📅 b\n⬜ c' }],
    }))!;
    expect(parsed.description).toBe('not a task');
    expect(parsed.tasks).toEqual([{ text: 'a b ⬜ c', isDone: false }]);
  });

  it('ignores other messages', () => {
    expect(parseChecklistText({ text: '📋 Plan\n⬜ one' })).toBeUndefined();
    expect(parseChecklistText({ text: 'text\n1/2 #checklist' })).toBeUndefined();
    expect(parseChecklistText({ text: '📋 Plan\n1/2 #checklist' })).toBeUndefined();
  });
});

describe('checklist changes', () => {
  it('gives the same list after the changes travel as text', () => {
    const next: Checklist = {
      ...CHECKLIST,
      tasks: [
        { ...CHECKLIST.tasks[0], isDone: false },
        { text: 'Pack bags', isDone: false, assignee: { name: 'Bob', userId: '7' } },
        CHECKLIST.tasks[2],
      ],
    };
    const changes = parseChecklistChanges(buildChecklistChangesText(diffChecklists(CHECKLIST, next)))!;
    expect(applyChecklistChanges(CHECKLIST, changes)).toEqual(next);
  });

  it('adds, removes and skips tasks that are gone', () => {
    const changes = parseChecklistChanges(buildChecklistChangesText([
      { type: 'add', task: { text: 'New' } },
      { type: 'remove', text: 'Pack' },
      { type: 'done', text: 'Pack' },
      { type: 'done', text: 'Call' },
    ]))!;
    expect(applyChecklistChanges(CHECKLIST, changes).tasks.map(({ text, isDone }) => [text, isDone])).toEqual([
      ['Buy tickets', true], ['Call', true], ['New', undefined],
    ]);
  });

  it('reports nothing for the same list', () => {
    expect(diffChecklists(CHECKLIST, CHECKLIST)).toEqual([]);
  });
});
