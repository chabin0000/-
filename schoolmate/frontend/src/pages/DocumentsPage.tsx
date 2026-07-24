import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { documentApi } from '../api/documents';
import { ErrorMessage } from '../components/ErrorMessage';
import { Loading } from '../components/Loading';
import { DocumentCard } from '../features/documents/DocumentCard';
import type { DocumentRecord } from '../types/document';

export function DocumentsPage() {
  const [items, setItems] = useState<DocumentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setItems(await documentApi.list());
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '분석 기록을 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function remove(id: number) {
    const item = items.find((document) => document.id === id);
    if (!window.confirm(`“${item?.document_title || item?.original_file_name || '이 문서'}” 기록을 삭제할까요? 캘린더 일정은 유지되고 문서 연결만 해제됩니다.`)) return;
    try {
      await documentApi.remove(id);
      setItems((current) => current.filter((document) => document.id !== id));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : '문서 기록을 삭제하지 못했습니다.');
    }
  }

  return (
    <section className="documents-page">
      <div className="page-heading-row">
        <div><span className="eyebrow">DOCUMENT HISTORY</span><h1>문서 분석 기록</h1><p>업로드한 파일, OCR 원문, 추출하고 저장한 일정 수를 다시 확인할 수 있어요.</p></div>
        <Link className="button" to="/upload">＋ 새 문서 분석</Link>
      </div>
      {error && <div className="load-error"><ErrorMessage message={error} /><button type="button" className="secondary small-button" onClick={() => void load()}>다시 불러오기</button></div>}
      {loading ? <Loading label="분석 기록을 불러오는 중…" /> : (
        <div className="document-list">
          {items.map((document) => <DocumentCard key={document.id} document={document} onDelete={(id) => void remove(id)} />)}
          {!items.length && <div className="empty"><b>아직 분석한 문서가 없어요.</b><span>첫 안내문을 분석하면 파일 이름과 분석 결과가 여기에 기록됩니다.</span></div>}
        </div>
      )}
    </section>
  );
}
