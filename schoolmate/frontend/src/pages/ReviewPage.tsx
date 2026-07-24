import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { classMapTransferApi } from '../api/classMapTransfers';
import { documentApi } from '../api/documents';
import { AnalysisSteps } from '../components/AnalysisSteps';
import { ErrorMessage } from '../components/ErrorMessage';
import { WarningList } from '../components/WarningList';
import { DocumentInfoForm } from '../features/analysis/DocumentInfoForm';
import {
  EventAnalysisCard,
  type ClassMapTarget,
} from '../features/analysis/EventAnalysisCard';
import { OcrPanel } from '../features/analysis/OcrPanel';
import type { AnalysisDraft, DocumentMetadataInput } from '../types/document';
import type { EventInput } from '../types/event';
import {
  clearAnalysisDraft,
  loadAnalysisDraft,
  persistAnalysisDraft,
  saveAnalysisDraft,
} from '../utils/analysisDraft';
import {
  buildClassMapReturnUrl,
  clearClassMapTransfer,
  loadClassMapTransfer,
} from '../utils/classMapTransfer';

function metadataFrom(draft: AnalysisDraft): DocumentMetadataInput {
  const { document_title, document_type, organization, grade, class_name } = draft.document;
  return { document_title, document_type, organization, grade, class_name };
}

export function ReviewPage() {
  const [draft, setDraft] = useState<AnalysisDraft | null>(() => loadAnalysisDraft());
  const [metadata, setMetadata] = useState<DocumentMetadataInput>(() => draft ? metadataFrom(draft) : {
    document_title: null,
    document_type: null,
    organization: null,
    grade: null,
    class_name: null,
  });
  const [events, setEvents] = useState<EventInput[]>(() => draft?.events ?? []);
  const [targets, setTargets] = useState<Array<ClassMapTarget | null>>(
    () => draft?.events.map(() => null) ?? [],
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const transfer = loadClassMapTransfer();

  useEffect(() => {
    if (!draft) return;
    persistAnalysisDraft({
      ...draft,
      document: { ...draft.document, ...metadata },
      events,
      selected: targets.map(Boolean),
    });
  }, [draft, events, metadata, targets]);

  const selectedCount = targets.filter(Boolean).length;
  const warnings = useMemo(
    () => draft ? [...new Set([...draft.warnings, ...draft.document.warnings])] : [],
    [draft],
  );

  if (!draft) {
    return (
      <section className="empty-page">
        <div className="empty-illustration" aria-hidden="true">?</div>
        <h1>확인할 분석 결과가 없어요</h1>
        <p>먼저 가정통신문이나 수행평가 안내 사진을 분석해 주세요.</p>
        <Link className="button" to="/upload">사진 분석하러 가기</Link>
      </section>
    );
  }

  function validateTransfer() {
    if (!transfer) return 'ClassMap에서 다시 사진 분석을 시작해 주세요.';
    if (!selectedCount) return '보낼 일정마다 저장 위치를 선택해 주세요.';

    for (let index = 0; index < events.length; index += 1) {
      if (!targets[index]) continue;
      if (!events[index].title.trim()) return `일정 ${index + 1}의 제목을 입력해 주세요.`;
      if (!events[index].start_date) return `일정 ${index + 1}의 날짜를 확인해 주세요.`;
    }
    return '';
  }

  async function sendToClassMap() {
    const validationMessage = validateTransfer();
    if (validationMessage || !transfer) {
      setError(validationMessage);
      return;
    }

    const items = events.flatMap((event, index) => {
      const target = targets[index];
      if (!target || !event.start_date) return [];
      const details = [
        event.description,
        event.student_action,
        event.materials ? `준비물: ${event.materials}` : null,
      ].filter(Boolean).join('\n');
      return [{
        title: event.title.trim(),
        subject: event.subject?.trim() ?? '',
        description: details,
        due_date: event.start_date,
        target,
      }];
    });

    setBusy(true);
    setError('');
    try {
      await classMapTransferApi.submit(
        transfer.transferId,
        transfer.transferToken,
        items,
      );
      const returnUrl = buildClassMapReturnUrl(transfer);
      clearAnalysisDraft();
      clearClassMapTransfer();
      window.location.assign(returnUrl);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'ClassMap으로 보내지 못했습니다. 다시 시도해 주세요.');
      setBusy(false);
    }
  }

  async function reanalyze() {
    if (!draft) return;
    if (!window.confirm('현재 수정한 내용은 사라지고 문서를 다시 분석합니다. 계속할까요?')) return;
    setBusy(true);
    setError('');
    setNotice('문서를 다시 읽고 있어요.');
    try {
      const next = saveAnalysisDraft(await documentApi.reanalyze(draft.document.id));
      setDraft(next);
      setMetadata(metadataFrom(next));
      setEvents(next.events);
      setTargets(next.events.map(() => null));
      setNotice(`재분석을 마쳤어요. 일정 ${next.events.length}개를 확인해 주세요.`);
    } catch (reason) {
      setNotice('');
      setError(reason instanceof Error ? reason.message : '문서를 다시 분석하지 못했습니다.');
    } finally {
      setBusy(false);
    }
  }

  function cancel() {
    if (!window.confirm('분석 결과 확인을 그만할까요? 아직 ClassMap에 저장되지 않았습니다.')) return;
    clearAnalysisDraft();
    if (transfer) {
      window.location.assign(transfer.returnUrl);
    }
  }

  return (
    <section className="review-page">
      <div className="page-intro review-intro">
        <div>
          <span className="eyebrow">ANALYSIS REVIEW</span>
          <h1>AI가 찾은 내용을 확인해 주세요</h1>
          <p className="lead">날짜와 내용을 확인한 뒤 각 일정의 저장 위치를 선택하세요.</p>
        </div>
        <button type="button" className="secondary" disabled={busy} onClick={() => void reanalyze()}>
          문서 다시 분석
        </button>
      </div>

      <div className={draft.analysis_mode === 'mock' ? 'analysis-source mock-source' : 'analysis-source'}>
        {transfer?.classId ? `받는 반: ${transfer.classId} · ` : ''}
        {draft.analysis_mode === 'mock'
          ? '현재 Mock 모드입니다.'
          : `분석 방식: ${draft.analysis_provider === 'gemini' ? 'Gemini 실제 AI' : 'OpenAI 실제 AI'}`}
      </div>
      <AnalysisSteps current={5} />

      {notice && <p className="success-message" role="status">{notice}</p>}
      {error && <ErrorMessage message={error} />}

      <article className="review-section document-information">
        <header className="review-section-head">
          <div>
            <span className="section-number">01</span>
            <div><h2>문서 정보</h2><p>{draft.document.original_file_name}</p></div>
          </div>
          <span className="status-chip completed">분석 완료</span>
        </header>
        <WarningList warnings={warnings} />
        <DocumentInfoForm value={metadata} onChange={setMetadata} disabled={busy} />
      </article>

      <section className="events-review-section">
        <div className="section-head review-events-head">
          <div>
            <span className="section-number">02</span>
            <div><h2>추출된 일정</h2><p>총 {events.length}개 중 {selectedCount}개 전송 준비</p></div>
          </div>
        </div>
        <div className="analysis-card-list">
          {events.map((event, index) => (
            <EventAnalysisCard
              key={index}
              index={index}
              value={event}
              selected={Boolean(targets[index])}
              target={targets[index]}
              disabled={busy}
              onSelected={(next) => {
                if (!next) setTargets(targets.map((value, itemIndex) => itemIndex === index ? null : value));
              }}
              onTarget={(next) => setTargets(targets.map((value, itemIndex) => itemIndex === index ? next : value))}
              onChange={(next) => setEvents(events.map((value, itemIndex) => itemIndex === index ? next : value))}
            />
          ))}
          {!events.length && (
            <div className="empty">
              <b>추출된 일정이 없습니다.</b>
              <span>원문을 확인한 뒤 다른 사진으로 다시 분석해 주세요.</span>
            </div>
          )}
        </div>
      </section>

      <section className="ocr-review-section">
        <div className="section-head">
          <div><span className="section-number">03</span><div><h2>인식한 원문</h2><p>AI 분석의 바탕이 된 글자예요.</p></div></div>
        </div>
        <OcrPanel text={draft.document.original_text} />
      </section>

      <div className="review-actions">
        <div><b>{selectedCount}개 전송 준비</b><small>버튼을 누르기 전에 날짜와 제목을 확인하세요.</small></div>
        <div className="actions">
          <button type="button" className="text-button" disabled={busy} onClick={cancel}>분석 취소</button>
          <button type="button" disabled={busy || selectedCount === 0} onClick={() => void sendToClassMap()}>
            {busy ? '보내는 중…' : 'ClassMap으로 보내기'}
          </button>
        </div>
      </div>
    </section>
  );
}
