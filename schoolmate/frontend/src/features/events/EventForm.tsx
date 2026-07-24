import type { EventInput, ReminderType } from '../../types/event';
import { nullable } from '../../utils/format';
import { DateField } from './DateField';

type Props = {
  value: EventInput;
  onChange: (next: EventInput) => void;
  disabled?: boolean;
  compact?: boolean;
};

export function EventForm({ value, onChange, disabled, compact = false }: Props) {
  const set = <K extends keyof EventInput>(key: K, next: EventInput[K]) => {
    onChange({ ...value, [key]: next });
  };
  const text = (key: keyof EventInput, input: string) => set(key, nullable(input) as never);

  return (
    <div className={`event-form ${compact ? 'compact' : ''}`}>
      <fieldset>
        <legend>기본 정보</legend>
        <div className="form-grid">
          <label className="wide">
            일정 제목 <span className="required">필수</span>
            <input
              required
              disabled={disabled}
              value={value.title}
              onChange={(event) => set('title', event.target.value)}
              placeholder="예: 현장체험학습 참가 신청 마감"
            />
          </label>
          <label>
            과목
            <input disabled={disabled} value={value.subject ?? ''} onChange={(event) => text('subject', event.target.value)} placeholder="예: 과학" />
          </label>
        </div>
      </fieldset>

      <fieldset>
        <legend>날짜와 장소</legend>
        <div className="form-grid four-columns">
          <DateField label="시작 날짜" disabled={disabled} value={value.start_date} onChange={(next) => set('start_date', next)} />
          <DateField label="종료 날짜" disabled={disabled} value={value.end_date} onChange={(next) => set('end_date', next)} />
          <label>
            시작 시간
            <input type="time" disabled={disabled} value={value.start_time?.slice(0, 5) ?? ''} onChange={(event) => text('start_time', event.target.value)} />
          </label>
          <label>
            종료 시간
            <input type="time" disabled={disabled} value={value.end_time?.slice(0, 5) ?? ''} onChange={(event) => text('end_time', event.target.value)} />
          </label>
          <label className="wide">
            장소
            <input disabled={disabled} value={value.location ?? ''} onChange={(event) => text('location', event.target.value)} placeholder="예: 학교 운동장" />
          </label>
        </div>
      </fieldset>

      <fieldset>
        <legend>준비와 행동</legend>
        <div className="form-grid">
          <label>
            준비물
            <input disabled={disabled} value={value.materials ?? ''} onChange={(event) => text('materials', event.target.value)} placeholder="예: 필기구, 물" />
          </label>
          <label className="wide">
            학생이 해야 할 일
            <input disabled={disabled} value={value.student_action ?? ''} onChange={(event) => text('student_action', event.target.value)} placeholder="예: 신청서를 담임 선생님께 제출" />
          </label>
        </div>
      </fieldset>

      <fieldset>
        <legend>추가 정보</legend>
        <div className="form-grid">
          <label className="wide">
            주요 안내
            <textarea disabled={disabled} value={value.description ?? ''} onChange={(event) => text('description', event.target.value)} />
          </label>
          <label>
            알림
            <select disabled={disabled} value={value.reminder_type} onChange={(event) => set('reminder_type', event.target.value as ReminderType)}>
              <option value="none">알림 없음</option>
              <option value="same_day">당일 알림</option>
              <option value="day_before">하루 전 알림</option>
            </select>
          </label>
        </div>
      </fieldset>
    </div>
  );
}
