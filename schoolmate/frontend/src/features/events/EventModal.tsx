import { useEffect, useState } from 'react';
import type { EventInput, SchoolEvent } from '../../types/event';
import { createEmptyEvent } from '../../types/event';
import { eventDateLabel } from '../../utils/format';
import { EventForm } from './EventForm';
import { WarningList } from '../../components/WarningList';

function DetailItem({ label, value }: { label: string; value?: string | null }) {
  return (
    <div className="detail-item">
      <dt>{label}</dt>
      <dd>{value || '없음'}</dd>
    </div>
  );
}

export function EventModal({
  item,
  initialDate,
  onClose,
  onSave,
  onDelete,
}: {
  item: SchoolEvent | null;
  initialDate?: string;
  onClose: () => void;
  onSave: (data: EventInput) => Promise<void>;
  onDelete: (id: number) => Promise<void>;
}) {
  const [data, setData] = useState<EventInput>(item ?? createEmptyEvent(initialDate ?? null));
  const [editing, setEditing] = useState(!item);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setData(item ?? createEmptyEvent(initialDate ?? null));
    setEditing(!item);
    setError('');
  }, [item, initialDate]);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!data.title.trim()) return setError('일정 제목을 입력해 주세요.');
    if (data.start_date && data.end_date && data.end_date < data.start_date) {
      return setError('종료 날짜는 시작 날짜보다 빠를 수 없습니다.');
    }
    setBusy(true);
    setError('');
    try {
      await onSave({ ...data, title: data.title.trim() });
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '일정을 저장하지 못했습니다.');
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    if (!item || !window.confirm(`“${item.title}” 일정을 삭제할까요?`)) return;
    setBusy(true);
    try {
      await onDelete(item.id);
      onClose();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '일정을 삭제하지 못했습니다.');
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={(event) => event.target === event.currentTarget && onClose()}>
      <section className="modal event-modal" role="dialog" aria-modal="true" aria-labelledby="event-modal-title">
        <header className="modal-head">
          <div>
            <span className="eyebrow">{item ? '일정 상세' : '새 일정'}</span>
            <h2 id="event-modal-title">{item?.title || '일정 직접 추가'}</h2>
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label="닫기">×</button>
        </header>

        {!editing && item ? (
          <>
            <div className="event-detail-date">
              <span className="subject-chip">{item.subject || '학교 일정'}</span>
              <strong>{eventDateLabel(item.start_date, item.end_date)}</strong>
              {(item.start_time || item.end_time) && <small>{item.start_time?.slice(0, 5) || '시간 미정'} ~ {item.end_time?.slice(0, 5) || ''}</small>}
            </div>
            <WarningList warnings={item.warnings} />
            <dl className="detail-grid">
              <DetailItem label="장소" value={item.location} />
              <DetailItem label="준비물" value={item.materials} />
              <DetailItem label="학생이 할 일" value={item.student_action} />
              <DetailItem label="주요 안내" value={item.description} />
              <DetailItem label="알림" value={{ none: '없음', same_day: '당일', day_before: '하루 전' }[item.reminder_type]} />
            </dl>
            {error && <p className="error" role="alert">{error}</p>}
            <div className="actions">
              <button type="button" className="danger" disabled={busy} onClick={remove}>삭제</button>
              <button type="button" className="secondary" onClick={onClose}>닫기</button>
              <button type="button" onClick={() => setEditing(true)}>수정하기</button>
            </div>
          </>
        ) : (
          <form onSubmit={submit}>
            <EventForm value={data} onChange={setData} disabled={busy} compact />
            {error && <p className="error" role="alert">{error}</p>}
            <div className="actions">
              {item && <button type="button" className="secondary" onClick={() => setEditing(false)}>수정 취소</button>}
              {!item && <button type="button" className="secondary" onClick={onClose}>취소</button>}
              <button disabled={busy}>{busy ? '저장하는 중…' : '저장'}</button>
            </div>
          </form>
        )}
      </section>
    </div>
  );
}
