export function formatDate(value: string | null | undefined) {
  if (!value) return '날짜 확인 필요';
  const [year, month, day] = value.split('-').map(Number);
  if (!year || !month || !day) return value;
  return `${year}. ${month}. ${day}.`;
}

export function formatDateTime(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function eventDateLabel(startDate: string | null, endDate?: string | null) {
  if (!startDate) return '날짜를 확인해 주세요';
  if (endDate && endDate !== startDate) return `${formatDate(startDate)} ~ ${formatDate(endDate)}`;
  return formatDate(startDate);
}

export function nullable(value: string) {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}
