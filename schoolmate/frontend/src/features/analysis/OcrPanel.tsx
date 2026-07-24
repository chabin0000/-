import { useState } from 'react';

export function OcrPanel({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  }

  return (
    <details className="ocr-panel">
      <summary>
        <span><b>OCR 원문</b><small>AI가 읽은 전체 글자를 확인할 수 있어요.</small></span>
        <span className="summary-hint">펼쳐 보기</span>
      </summary>
      <div className="ocr-toolbar">
        <span>{text.length.toLocaleString()}자</span>
        <button type="button" className="small-button secondary" onClick={copy}>{copied ? '복사했어요 ✓' : '원문 복사'}</button>
      </div>
      <pre>{text || '인식된 글자가 없습니다.'}</pre>
    </details>
  );
}
