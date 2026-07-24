const STEPS = ['이미지 업로드', '글자 인식', '일정 분석', '결과 검증', '분석 완료'];

export function AnalysisSteps({ current }: { current: number }) {
  return (
    <ol className="analysis-steps" aria-label="문서 분석 단계">
      {STEPS.map((label, index) => {
        const step = index + 1;
        const state = step < current ? 'done' : step === current ? 'current' : 'waiting';
        return (
          <li className={state} key={label} aria-current={state === 'current' ? 'step' : undefined}>
            <span>{state === 'done' ? '✓' : step}</span>
            <b>{label}</b>
          </li>
        );
      })}
    </ol>
  );
}
