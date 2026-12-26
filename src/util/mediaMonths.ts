type MonthCell = {
  // The date to show above the cell, when a month starts there
  monthDate?: number;
  // The grid column to start from, when the window begins in the middle of a month
  columnStart?: number;
};

const getMonth = (date: number) => {
  const day = new Date(date * 1000);
  return day.getFullYear() * 12 + day.getMonth();
};

/**
 * Places a window of a media list on a grid with a title above each month
 * @param dates - Dates of the whole loaded list in seconds, newest first
 */
export function buildMonthCells(dates: number[], windowStart: number, windowLength: number, columns: number) {
  const cells: MonthCell[] = [];

  for (let i = windowStart; i < Math.min(dates.length, windowStart + windowLength); i++) {
    const month = getMonth(dates[i]);
    if (i === 0 || getMonth(dates[i - 1]) !== month) {
      cells.push({ monthDate: dates[i] });
      continue;
    }

    if (i > windowStart) {
      cells.push({});
      continue;
    }

    let monthStart = i;
    while (monthStart > 0 && getMonth(dates[monthStart - 1]) === month) monthStart--;
    cells.push({ columnStart: ((i - monthStart) % columns) + 1 });
  }

  return cells;
}
