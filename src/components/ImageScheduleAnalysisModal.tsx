import { CalendarPlus, ImageUp, Send, X } from "lucide-react";
import { useRef, useState } from "react";
import { extractedScheduleSchema, isReadyForScheduleAction } from "../schemas/imageAnalysis";
import { analyzeScheduleImage, ImageAnalysisError, submitImageAnalysisProposal, validateAnalysisImage } from "../services/imageAnalysisService";
import { SCHEDULE_TYPES, scheduleTypeLabels, type ClassId, type ExtractedSchedule, type ScheduleDraft } from "../types";

type Props = {
  classId: ClassId;
  onCancel: () => void;
  onAddPersonal: (draft: ScheduleDraft) => void;
};

export default function ImageScheduleAnalysisModal({ classId, onCancel, onAddPersonal }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [analysisId, setAnalysisId] = useState("");
  const [schedules, setSchedules] = useState<ExtractedSchedule[]>([]);
  const [nickname, setNickname] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Record<string, "personal" | "proposal">>({});
  const [error, setError] = useState("");

  function selectFile(next?: File) {
    if (!next) return;
    try {
      validateAnalysisImage(next);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setFile(next); setPreviewUrl(URL.createObjectURL(next)); setSchedules([]); setAnalysisId(""); setError(""); setDone({});
    } catch (selectionError) { setError(selectionError instanceof Error ? selectionError.message : "이미지를 확인해 주세요."); }
  }

  async function analyze() {
    if (!file || busy) return;
    setBusy(true); setError("");
    try {
      const result = await analyzeScheduleImage(file, classId);
      setAnalysisId(result.analysisId); setSchedules(result.extractedSchedules);
      if (result.extractedSchedules.length === 0) setError("사진에서 일정 후보를 찾지 못했습니다. 다른 사진으로 시도해 주세요.");
    } catch (analysisError) { setError(analysisError instanceof Error ? analysisError.message : "사진 분석에 실패했습니다."); }
    finally { setBusy(false); }
  }

  function update(id: string, field: keyof ExtractedSchedule, value: string) {
    setSchedules((current) => current.map((schedule) => schedule.id === id ? {
      ...schedule,
      [field]: value,
      ...(field === "dueDate" && value ? { dateConfidence: "verified" as const, warnings: schedule.warnings.filter((warning) => warning.code !== "date-uncertain") } : {}),
    } : schedule));
  }

  function personal(schedule: ExtractedSchedule) {
    const parsed = extractedScheduleSchema.safeParse(schedule);
    if (!parsed.success || !isReadyForScheduleAction(parsed.data)) { setError("제목과 유효한 마감일을 먼저 입력해 주세요."); return; }
    onAddPersonal({ title: schedule.title, subject: schedule.subject, description: schedule.description, type: schedule.type, dueDate: schedule.dueDate });
    setDone((current) => ({ ...current, [schedule.id]: "personal" }));
  }

  async function propose(schedule: ExtractedSchedule) {
    const parsed = extractedScheduleSchema.safeParse(schedule);
    if (!parsed.success || !isReadyForScheduleAction(parsed.data)) { setError("제목과 유효한 마감일을 먼저 입력해 주세요."); return; }
    if (!nickname.trim()) { setError("반 일정 제안에 표시할 별명을 입력해 주세요."); return; }
    if (!analysisId || busy) return;
    setBusy(true); setError("");
    try {
      await submitImageAnalysisProposal({ analysisId, classId, nickname, schedule: { id: schedule.id, title: schedule.title, subject: schedule.subject, description: schedule.description, type: schedule.type, dueDate: schedule.dueDate } });
      setDone((current) => ({ ...current, [schedule.id]: "proposal" }));
    } catch (proposalError) { setError(proposalError instanceof ImageAnalysisError ? proposalError.message : "반 일정 제안에 실패했습니다."); }
    finally { setBusy(false); }
  }

  return <div className="modal-backdrop" role="presentation"><section className="schedule-modal image-analysis-modal" role="dialog" aria-modal="true" aria-labelledby="image-analysis-title">
    <header className="modal-header"><div><p className="overline">PHOTO SCHEDULE ANALYSIS</p><h2 id="image-analysis-title">사진으로 일정 분석</h2></div><button type="button" className="icon-button" onClick={onCancel} aria-label="사진 분석 닫기" title="닫기"><X size={18} /></button></header>
    {!analysisId && <><input ref={inputRef} hidden type="file" accept=".jpg,.jpeg,.png,image/jpeg,image/png" onChange={(event) => { selectFile(event.target.files?.[0]); event.target.value = ""; }} />
      <button type="button" className="image-dropzone" onClick={() => inputRef.current?.click()}><ImageUp size={26} aria-hidden="true" /><strong>{file ? "다른 사진 선택" : "사진을 선택하세요"}</strong><span>JPG, PNG · 최대 10MB</span></button>
      {previewUrl && <img className="image-analysis-preview" src={previewUrl} alt="분석할 사진 미리보기" />}
      <button type="button" className="primary-button image-analysis-start" disabled={!file || busy} onClick={() => void analyze()}>{busy ? "사진 분석 중..." : "AI 분석 시작"}</button>
    </>}
    {analysisId && <><label className="field-label">반 일정 제안 별명<input value={nickname} maxLength={20} onChange={(event) => setNickname(event.target.value)} placeholder="반 제안에만 사용" /></label>
      <div className="analysis-result-list">{schedules.map((schedule) => { const blocked = !isReadyForScheduleAction(schedule); const state = done[schedule.id]; return <article className="analysis-result-card" key={schedule.id}><div className="analysis-card-heading"><strong>{state === "personal" ? "내 일정에 추가됨" : state === "proposal" ? "반 일정 제안 완료" : "추출된 일정"}</strong>{blocked && <span className="warning-pill">날짜 확인 필요</span>}</div>
        <label className="field-label">제목<input value={schedule.title} maxLength={80} onChange={(event) => update(schedule.id, "title", event.target.value)} /></label>
        <label className="field-label">과목<input value={schedule.subject} maxLength={40} onChange={(event) => update(schedule.id, "subject", event.target.value)} /></label>
        <label className="field-label">유형<select value={schedule.type} onChange={(event) => update(schedule.id, "type", event.target.value)}>{SCHEDULE_TYPES.map((type) => <option value={type} key={type}>{scheduleTypeLabels[type]}</option>)}</select></label>
        <label className="field-label">마감일<input type="date" value={schedule.dueDate} onChange={(event) => update(schedule.id, "dueDate", event.target.value)} /></label>
        <label className="field-label">상세 내용<textarea rows={3} value={schedule.description} maxLength={1000} onChange={(event) => update(schedule.id, "description", event.target.value)} /></label>
        {schedule.warnings.map((warning) => <p className="analysis-warning" key={`${warning.code}-${warning.message}`}>{warning.message}</p>)}
        {!state && <div className="analysis-card-actions"><button type="button" className="secondary-button" disabled={blocked || busy} onClick={() => personal(schedule)}><CalendarPlus size={16} />내 일정 추가</button><button type="button" className="primary-button" disabled={blocked || busy} onClick={() => void propose(schedule)}><Send size={16} />반 일정 제안</button></div>}
      </article>; })}</div></>}
    {error && <p className="form-error" role="alert">{error}</p>}<footer className="modal-actions"><button type="button" className="ghost-button" onClick={onCancel}>닫기</button></footer>
  </section></div>;
}
