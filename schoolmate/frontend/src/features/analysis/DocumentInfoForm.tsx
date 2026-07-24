import type { DocumentMetadataInput } from '../../types/document';

export function DocumentInfoForm({
  value,
  onChange,
  disabled,
}: {
  value: DocumentMetadataInput;
  onChange: (next: DocumentMetadataInput) => void;
  disabled?: boolean;
}) {
  const set = (key: keyof DocumentMetadataInput, next: string) => {
    onChange({ ...value, [key]: next.trimStart() || null });
  };

  return (
    <div className="form-grid document-form">
      <label className="wide">
        문서 제목
        <input disabled={disabled} value={value.document_title ?? ''} onChange={(event) => set('document_title', event.target.value)} />
      </label>
      <label>
        문서 종류
        <input disabled={disabled} value={value.document_type ?? ''} onChange={(event) => set('document_type', event.target.value)} placeholder="예: 가정통신문" />
      </label>
      <label>
        학교 또는 기관
        <input disabled={disabled} value={value.organization ?? ''} onChange={(event) => set('organization', event.target.value)} />
      </label>
      <label>
        대상 학년
        <input disabled={disabled} value={value.grade ?? ''} onChange={(event) => set('grade', event.target.value)} placeholder="예: 1학년" />
      </label>
      <label>
        반
        <input disabled={disabled} value={value.class_name ?? ''} onChange={(event) => set('class_name', event.target.value)} placeholder="예: 3반" />
      </label>
    </div>
  );
}
