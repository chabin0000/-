import { X } from "lucide-react";
import { useMemo, useState } from "react";
import type {
  ConsumedSchoolMateTransfer,
  SchoolMateTransferItem,
} from "../services/schoolmateTransferService";
import {
  SCHEDULE_TYPES,
  scheduleTypeLabels,
  type ProposalDraft,
  type ScheduleDraft,
  type ScheduleType,
} from "../types";

type ImportDraft = SchoolMateTransferItem & { type: ScheduleType };

export default function SchoolMateImportModal({
  transfer,
  onCancel,
  onConfirm,
}: {
  transfer: ConsumedSchoolMateTransfer;
  onCancel: () => void;
  onConfirm: (
    personal: ScheduleDraft[],
    proposals: ProposalDraft[],
  ) => Promise<void>;
}) {
  const [items, setItems] = useState<ImportDraft[]>(() =>
    transfer.items.map((item) => ({
      ...item,
      start_date: item.start_date ?? null,
      type: "etc",
    })),
  );
  const [nickname, setNickname] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const needsNickname = useMemo(
    () => items.some((item) => item.target === "proposal"),
    [items],
  );

  function update(index: number, field: keyof ImportDraft, value: string) {
    setItems((current) =>
      current.map((item, itemIndex) =>
        itemIndex === index ? { ...item, [field]: value } : item,
      ),
    );
  }

  async function confirm() {
    if (items.some((item) => !item.title.trim() || !item.due_date)) {
      setError("모든 일정의 제목과 날짜를 확인해 주세요.");
      return;
    }
    if (
      items.some(
        (item) => item.start_date && item.start_date > item.due_date,
      )
    ) {
      setError("시작일은 종료일보다 늦을 수 없습니다.");
      return;
    }
    if (needsNickname && !nickname.trim()) {
      setError("반 일정 제안에 사용할 별명을 입력해 주세요.");
      return;
    }

    const drafts = items.map((item): ScheduleDraft => ({
      title: item.title.trim(),
      subject: item.subject.trim(),
      description: item.description.trim(),
      type: item.type,
      startDate: item.start_date ?? "",
      dueDate: item.due_date,
    }));
    const personal = drafts.filter((_, index) => items[index].target === "personal");
    const proposals = drafts.flatMap((draft, index) =>
      items[index].target === "proposal"
        ? [{ ...draft, nickname: nickname.trim() }]
        : [],
    );

    setBusy(true);
    setError("");
    try {
      await onConfirm(personal, proposals);
    } catch {
      setError("일정을 등록하지 못했습니다. 내용을 유지했으니 다시 시도해 주세요.");
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" role="presentation">
      <section
        className="schedule-modal schoolmate-import-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="schoolmate-import-title"
      >
        <header className="modal-header">
          <div>
            <p className="overline">SCHOOLMATE IMPORT</p>
            <h2 id="schoolmate-import-title">분석 일정 확인</h2>
          </div>
          <button type="button" className="icon-button" onClick={onCancel} aria-label="닫기">
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <p className="import-class-label">{transfer.class_id} 일정으로 가져옵니다.</p>
        <div className="schoolmate-import-list">
          {items.map((item, index) => (
            <article key={`${item.target}-${index}`} className="schoolmate-import-item">
              <strong>{item.target === "personal" ? "내 일정" : "반 일정 제안"}</strong>
              <label className="field-label">제목<input value={item.title} maxLength={80} onChange={(event) => update(index, "title", event.target.value)} /></label>
              <label className="field-label">과목<input value={item.subject} maxLength={40} onChange={(event) => update(index, "subject", event.target.value)} /></label>
              <label className="field-label">유형<select value={item.type} onChange={(event) => update(index, "type", event.target.value)}>{SCHEDULE_TYPES.map((type) => <option key={type} value={type}>{scheduleTypeLabels[type]}</option>)}</select></label>
              <div className="date-range-fields import-wide">
                <label className="field-label">시작일<input type="date" value={item.start_date ?? ""} max={item.due_date || undefined} onChange={(event) => update(index, "start_date", event.target.value)} /></label>
                <label className="field-label">종료일<input type="date" value={item.due_date} min={item.start_date ?? undefined} onChange={(event) => update(index, "due_date", event.target.value)} /></label>
              </div>
              <label className="field-label import-wide">상세 내용<textarea rows={3} value={item.description} maxLength={1000} onChange={(event) => update(index, "description", event.target.value)} /></label>
            </article>
          ))}
        </div>

        {needsNickname && (
          <label className="field-label">
            반 일정 제안 별명
            <input value={nickname} maxLength={20} onChange={(event) => setNickname(event.target.value)} placeholder="예: 차빈" />
          </label>
        )}
        {error && <p className="form-error" role="alert">{error}</p>}
        <footer className="modal-actions">
          <button type="button" className="ghost-button" disabled={busy} onClick={onCancel}>취소</button>
          <button type="button" className="primary-button" disabled={busy} onClick={() => void confirm()}>{busy ? "등록하는 중…" : "확인하고 등록"}</button>
        </footer>
      </section>
    </div>
  );
}
