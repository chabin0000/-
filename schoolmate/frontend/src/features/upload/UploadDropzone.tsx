import { useRef, useState } from 'react';
import { MAX_UPLOAD_BYTES } from '../../config';

const ALLOWED_TYPES = ['image/jpeg', 'image/png'];

export function UploadDropzone({
  file,
  onFile,
  disabled,
}: {
  file: File | null;
  onFile: (file: File | null, error?: string) => void;
  disabled?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);

  function choose(next?: File) {
    if (!next || disabled) return;
    const extension = next.name.split('.').pop()?.toLowerCase();
    if (!ALLOWED_TYPES.includes(next.type) || !['jpg', 'jpeg', 'png'].includes(extension ?? '')) {
      onFile(null, 'JPG, JPEG, PNG 이미지 파일만 올릴 수 있어요.');
      return;
    }
    if (next.size > MAX_UPLOAD_BYTES) {
      onFile(null, '파일 크기는 10MB 이하여야 해요.');
      return;
    }
    onFile(next);
  }

  return (
    <div
      className={`dropzone ${dragging ? 'dragging' : ''} ${file ? 'has-file' : ''}`}
      onDragOver={(event) => { event.preventDefault(); if (!disabled) setDragging(true); }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        choose(event.dataTransfer.files[0]);
      }}
      onClick={() => !disabled && inputRef.current?.click()}
      onKeyDown={(event) => {
        if (!disabled && (event.key === 'Enter' || event.key === ' ')) inputRef.current?.click();
      }}
      role="button"
      tabIndex={disabled ? -1 : 0}
      aria-disabled={disabled}
    >
      <input
        ref={inputRef}
        hidden
        type="file"
        accept=".jpg,.jpeg,.png,image/jpeg,image/png"
        disabled={disabled}
        onChange={(event) => {
          choose(event.target.files?.[0]);
          event.target.value = '';
        }}
      />
      <div className="upload-symbol" aria-hidden="true">＋</div>
      <strong>{file ? '다른 이미지로 바꾸기' : '이미지를 끌어 놓거나 눌러서 선택'}</strong>
      <span>JPG, JPEG, PNG · 최대 10MB</span>
      <small>글자가 선명하고 안내문 전체가 보이는 사진이 좋아요.</small>
    </div>
  );
}
