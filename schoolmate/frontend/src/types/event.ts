export type ReminderType = 'none' | 'same_day' | 'day_before';

export interface EventInput {
  document_id: number | null;
  subject: string | null;
  title: string;
  start_date: string | null;
  end_date: string | null;
  start_time: string | null;
  end_time: string | null;
  location: string | null;
  materials: string | null;
  target: string | null;
  description: string | null;
  student_action: string | null;
  parent_action: string | null;
  fee: string | null;
  contact: string | null;
  reminder_type: ReminderType;
  confidence: number | null;
  warnings: string[];
}

export interface SchoolEvent extends EventInput {
  id: number;
  created_at: string;
  updated_at: string;
}

export type EventCandidate = EventInput;

export const createEmptyEvent = (date: string | null = null): EventInput => ({
  document_id: null,
  subject: null,
  title: '',
  start_date: date,
  end_date: null,
  start_time: null,
  end_time: null,
  location: null,
  materials: null,
  target: null,
  description: null,
  student_action: null,
  parent_action: null,
  fee: null,
  contact: null,
  reminder_type: 'none',
  confidence: null,
  warnings: [],
});
