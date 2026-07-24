import type { CalendarItem } from "../types";
import type { CalendarDay } from "./date";

export type CalendarSegment = {
  item: CalendarItem;
  startColumn: number;
  span: number;
  lane: number;
  startsOn: string;
  continuesBefore: boolean;
  continuesAfter: boolean;
};

export type CalendarWeekLayout = {
  segments: CalendarSegment[];
  hiddenCounts: number[];
  laneCount: number;
};

function scheduleStart(item: CalendarItem): string {
  if (item.startDate && item.startDate <= item.dueDate) {
    return item.startDate;
  }
  return item.dueDate;
}

export function buildCalendarWeekLayout(
  week: CalendarDay[],
  items: CalendarItem[],
  maxLanes = 3,
): CalendarWeekLayout {
  const weekStart = week[0]?.dateKey;
  const weekEnd = week[6]?.dateKey;
  const hiddenCounts = Array(7).fill(0) as number[];

  if (!weekStart || !weekEnd) {
    return { segments: [], hiddenCounts, laneCount: 0 };
  }

  const candidates = items
    .map((item) => ({
      item,
      start: scheduleStart(item),
      end: item.dueDate,
    }))
    .filter(({ start, end }) => start <= weekEnd && end >= weekStart)
    .sort(
      (left, right) =>
        left.start.localeCompare(right.start) ||
        right.end.localeCompare(left.end) ||
        left.item.title.localeCompare(right.item.title),
    );

  const laneEnds: string[] = [];
  const segments: CalendarSegment[] = [];

  for (const candidate of candidates) {
    const clippedStart =
      candidate.start < weekStart ? weekStart : candidate.start;
    const clippedEnd = candidate.end > weekEnd ? weekEnd : candidate.end;
    const startColumn =
      week.findIndex((day) => day.dateKey === clippedStart) + 1;
    const endColumn = week.findIndex((day) => day.dateKey === clippedEnd) + 1;
    const lane = laneEnds.findIndex((laneEnd) => laneEnd < clippedStart);
    const targetLane = lane === -1 ? laneEnds.length : lane;

    if (targetLane >= maxLanes) {
      for (let index = startColumn - 1; index < endColumn; index += 1) {
        hiddenCounts[index] += 1;
      }
      continue;
    }

    laneEnds[targetLane] = clippedEnd;
    segments.push({
      item: candidate.item,
      startColumn,
      span: endColumn - startColumn + 1,
      lane: targetLane,
      startsOn: clippedStart,
      continuesBefore: candidate.start < weekStart,
      continuesAfter: candidate.end > weekEnd,
    });
  }

  return {
    segments,
    hiddenCounts,
    laneCount: Math.min(laneEnds.length, maxLanes),
  };
}
