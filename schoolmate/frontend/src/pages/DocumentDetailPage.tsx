import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { documentApi } from '../api/documents';
import { ErrorMessage } from '../components/ErrorMessage';
import { Loading } from '../components/Loading';
import { WarningList } from '../components/WarningList';
import { OcrPanel } from '../features/analysis/OcrPanel';
import { EventSummaryCard } from '../features/events/EventSummaryCard';
import type { DocumentDetail } from '../types/document';
import { formatDateTime } from '../utils/format';
import { saveAnalysisDraft } from '../utils/analysisDraft';

export function DocumentDetailPage() {
  const { documentId } = useParams();
  const id = Number(documentId);
  const navigate = useNavigate();
  const [item, setItem] = useState<DocumentDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    if (!Number.isInteger(id)) {
      setError('잘못된 문서 주소입니다.');
      setLoading(false);
      return;
    }
    try {
      setItem(await documentApi.get(id));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '문서 기록을 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { void load(); }, [load]);

  async function reanalyze() {
    if (!item || !window.confirm('이 문서에서 일정을 다시 추출할까요? 이미 저장한 일정은 그대로 유지됩니다.')) return;
    setBusy(true);
    setError('');
    try {
      const result = await documentApi.reanalyze(item.id);
      saveAnalysisDraft(result);
      navigate('/review');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '문서를 다시 분석하지 못했습니다.');
      setBusy(false);
    }
  }

  async function remove() {
    if (!item || !window.confirm('이 문서 기록을 삭제할까요? 캘린더 일정은 유지되고 문서 연결만 해제됩니다.')) return;
    setBusy(true);
    try {
      await documentApi.remove(item.id);
      navigate('/documents');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '문서를 삭제하지 못했습니다.');
      setBusy(false);
    }
  }

  if (loading) return <Loading label="문서 기록을 불러오는 중…" />;
  if (!item) return <section className="empty-page"><h1>문서를 찾을 수 없어요</h1>{error && <ErrorMessage message={error} />}<Link className="button" to="/documents">기록 목록으로</Link></section>;

  return (
    <section className="document-detail-page">
      <Link className="back-link" to="/documents">← 분석 기록</Link>
      <div className="page-heading-row detail-heading">
        <div><span className="type-chip">{item.document_type || '문서'}</span><h1>{item.document_title || item.original_file_name}</h1><p>{item.organization || '기관 미확인'} · {formatDateTime(item.created_at)}</p></div>
        <div className="actions"><button type="button" className="secondary" disabled={busy} onClick={() => void reanalyze()}>{busy ? '처리 중…' : '다시 분석'}</button><button type="button" className="danger" disabled={busy} onClick={() => void remove()}>기록 삭제</button></div>
      </div>
      {error && <ErrorMessage message={error} />}
      <WarningList warnings={item.warnings} />
      <div className="document-stats">
        <div><span>원본 파일</span><b>{item.original_file_name}</b></div>
        <div><span>분석 상태</span><b>{item.analysis_status === 'completed' ? '분석 완료' : item.analysis_status}</b></div>
        <div><span>추출한 일정</span><b>{item.extracted_event_count}개</b></div>
        <div><span>저장한 일정</span><b>{item.saved_event_count}개</b></div>
      </div>
      <section className="detail-section">
        <div className="section-head"><div><span className="eyebrow">SAVED EVENTS</span><h2>이 문서에서 저장한 일정</h2></div><Link to="/calendar">캘린더에서 보기 →</Link></div>
        <div className="upcoming-grid">{item.events.map((event) => <EventSummaryCard key={event.id} event={event} />)}{!item.events.length && <div className="empty"><b>저장된 일정이 없어요.</b><span>다시 분석한 뒤 필요한 일정을 선택해 저장할 수 있어요.</span></div>}</div>
      </section>
      <section className="detail-section"><div className="section-head"><div><span className="eyebrow">OCR TEXT</span><h2>인식한 전체 원문</h2></div></div><OcrPanel text={item.original_text} /></section>
    </section>
  );
}
