import { describe, expect, it } from "vitest";
import type { PersonalSchedule } from "../types";
import { getCalendarDays } from "./date";
import { buildCalendarWeekLayout } from "./calendarLayout";

function schedule(
  id: string,
  dueDate: string,
  startDate?: string,
): PersonalSchedule {
  return {
    source: "personal",
    id,
    grade: 1,
    classNo: 1,
    title: id,
    type: "homework",
    dueDate,
    ...(startDate ? { startDate } : {}),
    createdAt: "2026-07-01T00:00:00.000Z",
  };
}

describe("buildCalendarWeekLayout", () => {
  const weeks = Array.from({ length: 6 }, (_, index) =>
    getCalendarDays(new Date(2026, 6, 1)).slice(index * 7, index * 7 + 7),
  );

  it("기간 일정을 주 경계에서 나눠 연속 막대로 배치한다", () => {
    const item = schedule("여름방학", "2026-07-27", "2026-07-22");

    const first = buildCalendarWeekLayout(weeks[3], [item]);
    const second = buildCalendarWeekLayout(weeks[4], [item]);

    expect(first.segments[0]).toMatchObject({
      startColumn: 4,
      span: 4,
      continuesBefore: false,
      continuesAfter: true,
    });
    expect(second.segments[0]).toMatchObject({
      startColumn: 1,
      span: 2,
      continuesBefore: true,
      continuesAfter: false,
    });
  });

  it("시작일이 없는 기존 일정은 하루짜리 막대로 유지한다", () => {
    const item = schedule("보고서", "2026-07-24");
    const layout = buildCalendarWeekLayout(weeks[3], [item]);

    expect(layout.segments[0]).toMatchObject({
      startColumn: 6,
      span: 1,
      lane: 0,
    });
  });

  it("표시 레인을 초과한 일정 수를 날짜별로 집계한다", () => {
    const items = Array.from({ length: 5 }, (_, index) =>
      schedule(`일정-${index}`, "2026-07-24", "2026-07-22"),
    );
    const layout = buildCalendarWeekLayout(weeks[3], items, 3);

    expect(layout.segments).toHaveLength(3);
    expect(layout.hiddenCounts[5]).toBe(2);
  });
});
