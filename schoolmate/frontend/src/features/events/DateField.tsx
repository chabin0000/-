import { useEffect, useId, useState } from 'react';

const DEFAULT_YEAR = 2026;

type Props = {
  label: string;
  value: string | null;
  onChange: (next: string | null) => void;
  disabled?: boolean;
};

function splitDate(value: string | null) {
  if (!value) return { year: String(DEFAULT_YEAR), month: '', day: '' };
  const [year, month, day] = value.split('-');
  return { year: year || String(DEFAULT_YEAR), month: month || '', day: day || '' };
}

function daysInMonth(year: string, month: string) {
  const parsedYear = Number(year);
  const parsedMonth = Number(month);
  if (!parsedYear || !parsedMonth) return 31;
  return new Date(parsedYear, parsedMonth, 0).getDate();
}

export function DateField({ label, value, onChange, disabled }: Props) {
  const id = useId();
  const initial = splitDate(value);
  const [year, setYear] = useState(initial.year);
  const [month, setMonth] = useState(initial.month);
  const [day, setDay] = useState(initial.day);

  useEffect(() => {
    const next = splitDate(value);
    setYear(next.year);
    setMonth(next.month);
    setDay(next.day);
  }, [value]);

  function update(nextYear: string, nextMonth: string, nextDay: string) {
    setYear(nextYear);
    setMonth(nextMonth);

    const maxDay = daysInMonth(nextYear, nextMonth);
    const safeDay = nextDay && Number(nextDay) > maxDay ? String(maxDay).padStart(2, '0') : nextDay;
    setDay(safeDay);

    const parsedYear = Number(nextYear);
    if (parsedYear >= 1900 && parsedYear <= 2100 && nextMonth && safeDay) {
      onChange(`${String(parsedYear).padStart(4, '0')}-${nextMonth}-${safeDay}`);
    } else if (value && (!nextMonth || !safeDay)) {
      onChange(null);
    }
  }

  const dayCount = daysInMonth(year, month);

  return (
    <div className="date-field">
      <span className="date-field-label" id={`${id}-label`}>{label}</span>
      <div className="date-parts" aria-labelledby={`${id}-label`}>
        <label>
          <span className="sr-only">{label} 연도</span>
          <input
            type="number"
            min="1900"
            max="2100"
            disabled={disabled}
            value={year}
            onChange={(event) => update(event.target.value, month, day)}
            aria-label={`${label} 연도`}
          />
          <small>년</small>
        </label>
        <label>
          <span className="sr-only">{label} 월</span>
          <select
            disabled={disabled}
            value={month}
            onChange={(event) => update(year, event.target.value, day)}
            aria-label={`${label} 월`}
          >
            <option value="">월</option>
            {Array.from({ length: 12 }, (_, index) => {
              const number = String(index + 1).padStart(2, '0');
              return <option key={number} value={number}>{index + 1}월</option>;
            })}
          </select>
        </label>
        <label>
          <span className="sr-only">{label} 일</span>
          <select
            disabled={disabled || !month}
            value={day}
            onChange={(event) => update(year, month, event.target.value)}
            aria-label={`${label} 일`}
          >
            <option value="">일</option>
            {Array.from({ length: dayCount }, (_, index) => {
              const number = String(index + 1).padStart(2, '0');
              return <option key={number} value={number}>{index + 1}일</option>;
            })}
          </select>
        </label>
      </div>
      <small className={value ? 'date-status detected' : 'date-status'}>
        {value ? '선택된 날짜입니다. 사진의 내용과 맞는지 확인하세요.' : '사진에 날짜가 없어 직접 선택해 주세요. 기본 연도는 2026년입니다.'}
      </small>
    </div>
  );
}
