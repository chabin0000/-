import type { EventInput } from '../../types/event';
import { EventForm } from '../events/EventForm';
import { WarningList } from '../../components/WarningList';

export type ClassMapTarget = 'personal' | 'proposal';

export function EventAnalysisCard({
  index,
  value,
  selected,
  onSelected,
  onChange,
  target = null,
  onTarget = () => {},
  disabled,
}: {
  index: number;
  value: EventInput;
  selected: boolean;
  onSelected: (next: boolean) => void;
  onChange: (next: EventInput) => void;
  target?: ClassMapTarget | null;
  onTarget?: (next: ClassMapTarget) => void;
  disabled?: boolean;
}) {
  const confidence = value.confidence == null ? null : Math.round(value.confidence * 100);
  const confidenceTone = confidence == null ? 'unknown' : confidence >= 80 ? 'high' : confidence >= 60 ? 'medium' : 'low';

  return (
    <article className={`analysis-card ${selected ? 'selected' : ''}`}>
      <header className="analysis-card-head">
        <label className="select-event">
          <input type="checkbox" checked={selected} disabled={disabled} onChange={(event) => onSelected(event.target.checked)} />
          <span>일정 {index + 1} 저장</span>
        </label>
        {confidence != null && <span className={`confidence ${confidenceTone}`}>AI 신뢰도 {confidence}%</span>}
      </header>
      <WarningList warnings={value.warnings} />
      <EventForm value={value} onChange={onChange} disabled={disabled} />
      <div className="classmap-target-actions" aria-label={`일정 ${index + 1} 저장 위치`}>
        <button
          type="button"
          className={target === 'personal' ? 'target-button active' : 'target-button secondary'}
          aria-pressed={target === 'personal'}
          disabled={disabled}
          onClick={() => onTarget('personal')}
        >
          내 일정 추가
        </button>
        <button
          type="button"
          className={target === 'proposal' ? 'target-button active' : 'target-button secondary'}
          aria-pressed={target === 'proposal'}
          disabled={disabled}
          onClick={() => onTarget('proposal')}
        >
          반 일정 제안
        </button>
      </div>
    </article>
  );
}
