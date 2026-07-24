import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { documentApi } from '../api/documents';
import { eventApi } from '../api/events';
import { ErrorMessage } from '../components/ErrorMessage';
import { Loading } from '../components/Loading';
import { DocumentCard } from '../features/documents/DocumentCard';
import { EventSummaryCard } from '../features/events/EventSummaryCard';
import type { DocumentRecord } from '../types/document';
import type { SchoolEvent } from '../types/event';

export function HomePage() {
  const [events, setEvents] = useState<SchoolEvent[]>([]);
  const [documents, setDocuments] = useState<DocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [eventResult, documentResult] = await Promise.all([eventApi.list(), documentApi.list()]);
      setEvents(eventResult);
      setDocuments(documentResult);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '홈 정보를 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const upcoming = useMemo(() => {
    const today = new Date().toISOString().slice(0, 10);
    return events
      .filter((event) => !event.start_date || event.start_date >= today)
      .sort((a, b) => (a.start_date ?? '9999').localeCompare(b.start_date ?? '9999'))
      .slice(0, 3);
  }, [events]);

  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <span className="eyebrow">학교 안내문 정리, 이제 사진 한 장이면 돼요</span>
          <h1>가정통신문을 읽고<br /><em>중요한 일정만 쏙.</em></h1>
          <p>사진을 올리면 AI가 글자를 읽고 날짜, 장소, 준비물과 해야 할 일을 찾아줘요. 확인한 일정만 캘린더에 저장하세요.</p>
          <div className="hero-actions">
            <Link className="button large-button" to="/upload">가정통신문 분석하기</Link>
            <Link className="button secondary" to="/calendar">내 캘린더 보기</Link>
          </div>
          <div className="trust-row"><span>✓ API 키 없이 Mock 모드 가능</span><span>✓ 저장 전 직접 확인</span></div>
        </div>
        <div className="hero-visual" aria-hidden="true">
          <div className="floating-note note-back">준비물<br /><b>도시락 · 물</b></div>
          <div className="document-preview-card">
            <span>가 정 통 신 문</span>
            <b>현장체험학습 안내</b>
            <i /><i /><i />
            <div className="scan-line" />
          </div>
          <div className="floating-note note-front"><strong>AI 분석 완료</strong><small>일정 3개를 찾았어요</small></div>
        </div>
      </section>

      <section className="how-it-works" aria-labelledby="flow-title">
        <div className="section-heading centered">
          <span className="eyebrow">HOW IT WORKS</span>
          <h2 id="flow-title">세 단계면 일정 정리 끝</h2>
        </div>
        <ol className="flow-cards">
          <li><span>1</span><div><b>사진 올리기</b><p>가정통신문이나 수행평가 안내표를 선택해요.</p></div></li>
          <li><span>2</span><div><b>AI 결과 확인</b><p>틀린 글자나 불확실한 날짜를 직접 고쳐요.</p></div></li>
          <li><span>3</span><div><b>캘린더 저장</b><p>필요한 일정만 골라 한 번에 저장해요.</p></div></li>
        </ol>
      </section>

      {error && <div className="load-error"><ErrorMessage message={error} /><button className="secondary small-button" onClick={() => void load()}>다시 불러오기</button></div>}
      {loading ? <Loading label="학교 일정을 불러오는 중…" /> : (
        <>
          <section className="home-section">
            <div className="section-head">
              <div><span className="eyebrow">UP NEXT</span><h2>다가오는 일정</h2></div>
              <Link to="/calendar">전체 일정 보기 →</Link>
            </div>
            <div className="upcoming-grid">
              {upcoming.map((event) => <EventSummaryCard key={event.id} event={event} />)}
              {!upcoming.length && <div className="empty"><b>다가오는 일정이 아직 없어요.</b><span>안내문을 분석해 첫 일정을 추가해 보세요.</span><Link className="button small-button" to="/upload">사진 분석하기</Link></div>}
            </div>
          </section>

          <section className="home-section">
            <div className="section-head">
              <div><span className="eyebrow">RECENT DOCUMENTS</span><h2>최근 분석 문서</h2></div>
              <Link to="/documents">분석 기록 보기 →</Link>
            </div>
            <div className="document-list compact-list">
              {documents.slice(0, 3).map((document) => <DocumentCard key={document.id} document={document} />)}
              {!documents.length && <div className="empty"><b>분석한 문서가 아직 없어요.</b><span>업로드한 문서 기록은 여기에 안전하게 모여요.</span></div>}
            </div>
          </section>
        </>
      )}
    </>
  );
}
