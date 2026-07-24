import { Link } from 'react-router-dom';
import type { DocumentRecord } from '../../types/document';
import { formatDateTime } from '../../utils/format';

export function DocumentCard({ document, onDelete }: { document: DocumentRecord; onDelete?: (id: number) => void }) {
  return (
    <article className="document-card">
      <div className="document-icon" aria-hidden="true">문서</div>
      <div className="document-card-body">
        <div className="card-chips">
          <span className="type-chip">{document.document_type || '종류 미확인'}</span>
          <span className={`status-chip ${document.analysis_status}`}>{document.analysis_status === 'completed' ? '분석 완료' : document.analysis_status}</span>
        </div>
        <h3>{document.document_title || document.original_file_name}</h3>
        <p>{document.organization || '기관 미확인'} · {formatDateTime(document.created_at)}</p>
        <div className="document-counts">
          <span>찾은 일정 <b>{document.extracted_event_count}</b></span>
          <span>저장한 일정 <b>{document.saved_event_count}</b></span>
          {document.warnings.length > 0 && <span className="warning-count">경고 {document.warnings.length}</span>}
        </div>
      </div>
      <div className="document-card-actions">
        <Link className="button secondary small-button" to={`/documents/${document.id}`}>기록 보기</Link>
        {onDelete && <button type="button" className="text-danger small-button" onClick={() => onDelete(document.id)}>삭제</button>}
      </div>
    </article>
  );
}
