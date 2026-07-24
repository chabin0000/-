import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { documentApi } from '../api/documents';
import { AnalysisSteps } from '../components/AnalysisSteps';
import { ErrorMessage } from '../components/ErrorMessage';
import { UploadDropzone } from '../features/upload/UploadDropzone';
import { saveAnalysisDraft } from '../utils/analysisDraft';

const STEP_MESSAGES: Record<number, string> = {
  1: '분석할 이미지를 준비해 주세요.',
  2: 'OCR이 이미지 속 한글을 읽고 있어요.',
  3: 'AI가 날짜와 해야 할 일을 나누고 있어요.',
  4: '날짜 형식과 결과를 안전하게 확인하고 있어요.',
  5: '분석을 마쳤어요. 결과 확인 화면으로 이동할게요.',
};

export function UploadPage() {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');
  const [imageWarning, setImageWarning] = useState('');
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(1);
  const navigate = useNavigate();

  useEffect(() => {
    if (!file) {
      setPreview('');
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function updateFile(next: File | null, message?: string) {
    setFile(next);
    setError(message ?? '');
    setImageWarning('');
    setStep(1);
  }

  async function analyze() {
    if (!file) {
      setError('먼저 분석할 이미지를 선택해 주세요.');
      return;
    }
    setBusy(true);
    setError('');
    setStep(2);
    const timers = [
      window.setTimeout(() => setStep(3), 700),
      window.setTimeout(() => setStep(4), 1500),
    ];
    try {
      const result = await documentApi.analyze(file);
      timers.forEach(window.clearTimeout);
      saveAnalysisDraft(result);
      setStep(5);
      window.setTimeout(() => navigate('/review'), 350);
    } catch (reason) {
      timers.forEach(window.clearTimeout);
      setStep(1);
      setError(reason instanceof Error ? reason.message : '문서를 분석하지 못했습니다.');
      setBusy(false);
    }
  }

  return (
    <section className="upload-page narrow-wide">
      <div className="page-intro centered">
        <span className="eyebrow">DOCUMENT ANALYSIS</span>
        <h1>학교 안내문을 올려 주세요</h1>
        <p className="lead">사진은 서버의 OCR과 AI를 거쳐 분석되며, 일정은 확인하기 전까지 캘린더에 저장되지 않아요.</p>
      </div>

      <AnalysisSteps current={step} />

      <div className="upload-workspace">
        <UploadDropzone file={file} disabled={busy} onFile={updateFile} />
        {preview && (
          <article className="preview-card">
            <div className="preview-image-wrap">
              <img
                src={preview}
                alt="선택한 학교 안내문 미리보기"
                onLoad={(event) => {
                  const { naturalWidth, naturalHeight } = event.currentTarget;
                  setImageWarning(naturalWidth < 500 || naturalHeight < 500 ? '이미지가 작아 글자 인식이 부정확할 수 있어요. 더 큰 사진을 권장합니다.' : '');
                }}
              />
            </div>
            <div className="file-info">
              <span className="file-type">{file?.type === 'image/png' ? 'PNG' : 'JPG'}</span>
              <div><b>{file?.name}</b><small>{file ? `${(file.size / 1024 / 1024).toFixed(2)} MB` : ''}</small></div>
              <div className="file-actions">
                <button type="button" className="secondary small-button" disabled={busy} onClick={() => document.querySelector<HTMLInputElement>('.dropzone input')?.click()}>파일 변경</button>
                <button type="button" className="text-danger small-button" disabled={busy} onClick={() => updateFile(null)}>삭제</button>
              </div>
            </div>
          </article>
        )}

        {imageWarning && <p className="warning" role="status">{imageWarning}</p>}
        {error && <ErrorMessage message={error} />}

        {busy && (
          <div className="analysis-status" role="status" aria-live="polite">
            <span className="status-pulse" />
            <div><b>{STEP_MESSAGES[step]}</b><small>문서 크기에 따라 잠시 시간이 걸릴 수 있어요.</small></div>
          </div>
        )}
        <button className="wide-button large-button" disabled={!file || busy} onClick={() => void analyze()}>
          {busy ? '문서를 분석하는 중…' : 'AI 분석 시작'}
        </button>
        <p className="privacy-note">업로드된 파일 이름은 안전하게 처리되며, API 키나 내부 오류 정보는 화면에 표시하지 않습니다.</p>
      </div>
    </section>
  );
}
