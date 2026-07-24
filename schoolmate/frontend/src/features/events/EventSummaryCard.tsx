import type { SchoolEvent } from '../../types/event';
import { eventDateLabel } from '../../utils/format';

export function EventSummaryCard({ event, onClick }: { event: SchoolEvent; onClick?: () => void }) {
  const content = (
    <>
      <div className="summary-card-date">
        <span>{event.start_date?.slice(5).replace('-', '/') || '날짜 미정'}</span>
        {event.start_time && <small>{event.start_time.slice(0, 5)}</small>}
      </div>
      <div className="summary-card-body">
        <span className="subject-chip">{event.subject || '학교 일정'}</span>
        <h3>{event.title}</h3>
        <p>{eventDateLabel(event.start_date, event.end_date)}{event.location ? ` · ${event.location}` : ''}</p>
      </div>
    </>
  );
  return onClick ? <button type="button" className="event-summary-card clickable" onClick={onClick}>{content}</button> : <article className="event-summary-card">{content}</article>;
}
