import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import FullCalendar from '@fullcalendar/react';
import dayGridPlugin from '@fullcalendar/daygrid';
import interactionPlugin from '@fullcalendar/interaction';
import koLocale from '@fullcalendar/core/locales/ko';
import type { EventClickArg } from '@fullcalendar/core';
import { eventApi } from '../api/events';
import { ErrorMessage } from '../components/ErrorMessage';
import { Loading } from '../components/Loading';
import { EventModal } from '../features/events/EventModal';
import { EventSummaryCard } from '../features/events/EventSummaryCard';
import type { EventInput, SchoolEvent } from '../types/event';

type ModalState = { item: SchoolEvent | null; initialDate?: string } | null;

function nextDay(value: string) {
  const date = new Date(`${value}T00:00:00`);
  date.setDate(date.getDate() + 1);
  return date.toISOString().slice(0, 10);
}

function colorIndex(subject: string | null) {
  const value = subject || '학교 일정';
  return [...value].reduce((sum, letter) => sum + (letter.codePointAt(0) ?? 0), 0) % 5;
}

export function CalendarPage() {
  const location = useLocation();
  const [items, setItems] = useState<SchoolEvent[]>([]);
  const [modal, setModal] = useState<ModalState>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [subject, setSubject] = useState('all');
  const notice = (location.state as { notice?: string } | null)?.notice;

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setItems(await eventApi.list());
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '일정을 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const subjects = useMemo(() => [...new Set(items.map((item) => item.subject || '학교 일정'))].sort(), [items]);
  const filtered = useMemo(() => subject === 'all' ? items : items.filter((item) => (item.subject || '학교 일정') === subject), [items, subject]);
  const calendarEvents = useMemo(() => filtered.filter((item) => item.start_date).map((item) => {
    const timed = Boolean(item.start_time);
    const start = timed ? `${item.start_date}T${item.start_time}` : item.start_date!;
    let end: string | undefined;
    if (timed && (item.end_date || item.end_time)) {
      end = `${item.end_date || item.start_date}T${item.end_time || item.start_time}`;
    } else if (!timed && item.end_date) {
      end = nextDay(item.end_date);
    }
    return {
      id: String(item.id),
      title: `${item.subject || '학교 일정'} · ${item.title}`,
      start,
      end,
      allDay: !timed,
      classNames: [`event-color-${colorIndex(item.subject)}`],
    };
  }), [filtered]);

  const upcoming = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return filtered
      .filter((item) => !item.start_date || item.start_date >= today)
      .sort((a, b) => (a.start_date ?? '9999').localeCompare(b.start_date ?? '9999'))
      .slice(0, 8);
  }, [filtered]);

  async function save(data: EventInput) {
    if (modal?.item) await eventApi.update(modal.item.id, data);
    else await eventApi.create(data);
    await load();
  }

  async function remove(id: number) {
    await eventApi.remove(id);
    await load();
  }

  function selectEvent(info: EventClickArg) {
    const item = items.find((event) => event.id === Number(info.event.id));
    if (item) setModal({ item });
  }

  return (
    <section className="calendar-page">
      <div className="page-heading-row">
        <div><span className="eyebrow">MY CALENDAR</span><h1>학교 일정 캘린더</h1><p>저장한 일정을 과목별 색상으로 한눈에 확인하세요.</p></div>
        <button type="button" onClick={() => setModal({ item: null })}>＋ 일정 직접 추가</button>
      </div>
      {notice && <p className="success-message" role="status">{notice}</p>}
      {error && <div className="load-error"><ErrorMessage message={error} /><button type="button" className="secondary small-button" onClick={() => void load()}>다시 불러오기</button></div>}
      {loading ? <Loading label="캘린더를 불러오는 중…" /> : (
        <>
          <div className="calendar-filter-row">
            <div className="calendar-legend">
              {subjects.slice(0, 5).map((name) => <span key={name}><i className={`legend-color event-color-${colorIndex(name)}`} />{name}</span>)}
            </div>
            <label>일정 분류<select value={subject} onChange={(event) => setSubject(event.target.value)}><option value="all">전체 일정</option>{subjects.map((name) => <option value={name} key={name}>{name}</option>)}</select></label>
          </div>
          <div className="calendar-layout">
            <div className="calendar-shell">
              <FullCalendar
                plugins={[dayGridPlugin, interactionPlugin]}
                initialView="dayGridMonth"
                locale={koLocale}
                height="auto"
                headerToolbar={{ left: 'prev,next today', center: 'title', right: '' }}
                buttonText={{ today: '오늘' }}
                dayMaxEvents={3}
                events={calendarEvents}
                eventClick={selectEvent}
                dateClick={(info) => setModal({ item: null, initialDate: info.dateStr })}
              />
            </div>
            <aside className="upcoming-panel">
              <div className="aside-head"><div><span className="eyebrow">UP NEXT</span><h2>다가오는 일정</h2></div><b>{upcoming.length}</b></div>
              <div className="upcoming-list">
                {upcoming.map((event) => <EventSummaryCard key={event.id} event={event} onClick={() => setModal({ item: event })} />)}
                {!upcoming.length && <div className="mini-empty"><b>예정된 일정이 없어요.</b><span>달력의 날짜를 누르면 직접 추가할 수 있어요.</span></div>}
              </div>
            </aside>
          </div>
          {items.some((item) => !item.start_date) && <p className="calendar-note">날짜 미정 일정은 오른쪽 목록에서 확인할 수 있으며, 날짜를 입력하면 달력에도 표시됩니다.</p>}
        </>
      )}
      {modal && <EventModal item={modal.item} initialDate={modal.initialDate} onClose={() => setModal(null)} onSave={save} onDelete={remove} />}
    </section>
  );
}
