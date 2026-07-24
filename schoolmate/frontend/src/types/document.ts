import type { EventCandidate, SchoolEvent } from './event';

export interface DocumentRecord {
  id: number;
  original_file_name: string;
  source_image_name?: string | null;
  document_title: string | null;
  document_type: string | null;
  organization: string | null;
  grade: string | null;
  class_name: string | null;
  original_text: string;
  analysis_status: string;
  warnings: string[];
  extracted_event_count: number;
  saved_event_count: number;
  created_at: string;
  updated_at: string;
}

export interface DocumentDetail extends DocumentRecord {
  events: SchoolEvent[];
}

export type DocumentMetadataInput = Pick<
  DocumentRecord,
  'document_title' | 'document_type' | 'organization' | 'grade' | 'class_name'
>;

export interface DocumentAnalysis {
  document: DocumentRecord;
  events: EventCandidate[];
  warnings: string[];
  analysis_provider: 'mock' | 'openai' | 'gemini';
  analysis_mode: 'mock' | 'live';
}

export interface AnalysisDraft extends DocumentAnalysis {
  selected: boolean[];
}
