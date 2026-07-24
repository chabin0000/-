import { api } from './client';
import type { ClassMapTarget } from '../features/analysis/EventAnalysisCard';
import type { EventInput } from '../types/event';

export type ClassMapTransferItem = {
  title: string;
  subject: string;
  description: string;
  start_date: string | null;
  due_date: string;
  target: ClassMapTarget;
};

export function buildClassMapTransferItem(
  event: EventInput,
  target: ClassMapTarget,
): ClassMapTransferItem {
  if (!event.start_date) {
    throw new Error('일정 날짜를 확인해 주세요.');
  }
  const hasPeriod =
    Boolean(event.end_date) &&
    event.end_date !== event.start_date &&
    event.end_date! >= event.start_date;
  const details = [
    event.description,
    event.student_action,
    event.materials ? `준비물: ${event.materials}` : null,
  ].filter(Boolean).join('\n');

  return {
    title: event.title.trim(),
    subject: event.subject?.trim() ?? '',
    description: details,
    start_date: hasPeriod ? event.start_date : null,
    due_date: hasPeriod ? event.end_date! : event.start_date,
    target,
  };
}

export const classMapTransferApi = {
  submit(
    transferId: string,
    transferToken: string,
    items: ClassMapTransferItem[],
  ) {
    return api<{ status: 'ready' }>(
      `/classmap-transfers/${encodeURIComponent(transferId)}/submit`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transfer_token: transferToken,
          items,
        }),
      },
    );
  },
};
