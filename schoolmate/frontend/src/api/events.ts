import { api } from './client';
import type { EventInput, SchoolEvent } from '../types/event';

type EventFilters = {
  documentId?: number;
  startDate?: string;
  endDate?: string;
  subject?: string;
};

export interface BulkEventResult {
  events: SchoolEvent[];
  created_count: number;
}

function queryString(filters?: EventFilters) {
  const query = new URLSearchParams();
  if (filters?.documentId) query.set('document_id', String(filters.documentId));
  if (filters?.startDate) query.set('start_date', filters.startDate);
  if (filters?.endDate) query.set('end_date', filters.endDate);
  if (filters?.subject) query.set('subject', filters.subject);
  const value = query.toString();
  return value ? `?${value}` : '';
}

export const eventApi = {
  list: (filters?: EventFilters) => api<SchoolEvent[]>(`/events${queryString(filters)}`),
  get: (id: number) => api<SchoolEvent>(`/events/${id}`),
  create: (data: EventInput) =>
    api<SchoolEvent>('/events', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  createBulk: (events: EventInput[]) =>
    api<BulkEventResult>('/events/bulk', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ events }),
    }),
  update: (id: number, data: EventInput) =>
    api<SchoolEvent>(`/events/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  remove: (id: number) => api<void>(`/events/${id}`, { method: 'DELETE' }),
};
