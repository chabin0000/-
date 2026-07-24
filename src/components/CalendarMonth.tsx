import { ChevronLeft, ChevronRight } from "lucide-react";
import type { CSSProperties } from "react";
import type { CalendarItem } from "../types";
import { buildCalendarWeekLayout } from "../utils/calendarLayout";
import { getCalendarDays, getMonthLabel } from "../utils/date";

type CalendarMonthProps = {
  activeMonth: Date;
  items: CalendarItem[];
  onPrevMonth: () => void;
  onNextMonth: () => void;
  onSelectDate: (dateKey: string) => void;
  onSelectItem: (item: CalendarItem) => void;
};

const weekdays = ["일", "월", "화", "수", "목", "금", "토"];

export default function CalendarMonth({
  activeMonth,
  items,
  onPrevMonth,
  onNextMonth,
  onSelectDate,
  onSelectItem,
}: CalendarMonthProps) {
  const calendarDays = getCalendarDays(activeMonth);
  const calendarWeeks = Array.from({ length: 6 }, (_, index) =>
    calendarDays.slice(index * 7, index * 7 + 7),
  );

  return (
    <section className="calendar-section" aria-labelledby="calendar-title">
      <div className="calendar-toolbar">
        <button type="button" className="secondary-button" onClick={onPrevMonth}>
          <ChevronLeft size={18} aria-hidden="true" />
          이전 달
        </button>
        <h2 id="calendar-title">{getMonthLabel(activeMonth)}</h2>
        <button type="button" className="secondary-button" onClick={onNextMonth}>
          다음 달
          <ChevronRight size={18} aria-hidden="true" />
        </button>
      </div>

      <div className="calendar-grid" role="grid" aria-label="월간 캘린더">
        <div className="calendar-row" role="row">
          {weekdays.map((weekday) => (
            <div key={weekday} className="weekday-cell" role="columnheader">
              {weekday}
            </div>
          ))}
        </div>

        {calendarWeeks.map((week, weekIndex) => {
          const layout = buildCalendarWeekLayout(week, items);
          const weekStyle = {
            "--calendar-lanes": layout.laneCount,
          } as CSSProperties;

          return (
            <div
              className="calendar-week"
              role="row"
              key={weekIndex}
              style={weekStyle}
            >
              {week.map((day, dayIndex) => (
                <div
                  key={day.dateKey}
                  role="gridcell"
                  style={{ gridColumn: dayIndex + 1, gridRow: 1 }}
                  className={[
                    "date-cell",
                    day.isCurrentMonth ? "" : "is-muted",
                    day.isToday ? "is-today" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                  onClick={() => onSelectDate(day.dateKey)}
                >
                  <button
                    type="button"
                    className="date-number-button"
                    onClick={(event) => {
                      event.stopPropagation();
                      onSelectDate(day.dateKey);
                    }}
                    aria-label={`${day.dateKey} 일정 추가`}
                    title={`${day.dateKey} 일정 추가`}
                  >
                    <span className="date-number">{day.dayNumber}</span>
                  </button>
                </div>
              ))}

              {layout.segments.map((segment) => {
                const sourceLabel =
                  segment.item.source === "personal" ? "내 일정" : "반 일정";
                const compactSourceLabel =
                  segment.item.source === "personal" ? "내" : "반";
                const segmentStyle = {
                  gridColumn: `${segment.startColumn} / span ${segment.span}`,
                  "--event-lane": segment.lane,
                } as CSSProperties;

                return (
                  <button
                    key={`${segment.item.source}:${segment.item.id}:${weekIndex}`}
                    type="button"
                    className={[
                      "event-pill",
                      "calendar-range",
                      `type-${segment.item.type}`,
                      segment.continuesBefore ? "continues-before" : "",
                      segment.continuesAfter ? "continues-after" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    style={segmentStyle}
                    onClick={(event) => {
                      event.stopPropagation();
                      onSelectItem(segment.item);
                    }}
                    aria-label={`${segment.startsOn} ${segment.item.title} ${sourceLabel} 열기`}
                    title={`${segment.item.title} · ${sourceLabel}`}
                  >
                    <span className="event-title">{segment.item.title}</span>
                    <small
                      className={`source-badge source-${segment.item.source}`}
                      aria-hidden="true"
                    >
                      <span className="source-label-compact">
                        {compactSourceLabel}
                      </span>
                      <span className="source-label-full">{sourceLabel}</span>
                    </small>
                  </button>
                );
              })}

              {layout.hiddenCounts.map(
                (count, dayIndex) =>
                  count > 0 && (
                    <span
                      className="more-count calendar-more-count"
                      key={`more-${dayIndex}`}
                      style={{ gridColumn: dayIndex + 1 }}
                    >
                      +{count}
                    </span>
                  ),
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
