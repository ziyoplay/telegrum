import { buildMonthCells } from './mediaMonths';

const day = (month: number, date: number) => new Date(2026, month - 1, date, 12).getTime() / 1000;

describe('buildMonthCells', () => {
  const dates = [day(12, 5), day(12, 1), day(11, 30), day(11, 20), day(11, 10), day(11, 3), day(11, 1)];

  it('titles each month', () => {
    const cells = buildMonthCells(dates, 0, 10, 3);
    expect(cells).toHaveLength(7);
    expect(cells.map(({ monthDate }) => monthDate)).toEqual([
      day(12, 5), undefined, day(11, 30), undefined, undefined, undefined, undefined,
    ]);
  });

  it('keeps the columns when the window starts inside a month', () => {
    expect(buildMonthCells(dates, 4, 2, 3)).toEqual([{ columnStart: 3 }, {}]);
    expect(buildMonthCells(dates, 5, 2, 3)[0]).toEqual({ columnStart: 1 });
  });
});
