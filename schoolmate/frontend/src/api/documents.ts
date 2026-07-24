import { api } from './client';
import type {
  DocumentAnalysis,
  DocumentDetail,
  DocumentMetadataInput,
  DocumentRecord,
} from '../types/document';
import type { EventCandidate } from '../types/event';

type RawAnalysis = Omit<DocumentAnalysis, 'events'> & {
  events: Array<Omit<EventCandidate, 'title' | 'warnings'> & { title: string | null; warnings?: string[] | null }>;
};

function normalizeAnalysis(result: RawAnalysis): DocumentAnalysis {
  return {
    ...result,
    document: {
      ...result.document,
      warnings: result.document.warnings ?? [],
    },
    warnings: result.warnings ?? [],
    analysis_provider: result.analysis_provider ?? 'mock',
    analysis_mode: result.analysis_mode ?? 'mock',
    events: result.events.map((event) => ({
      ...event,
      title: event.title ?? '',
      warnings: event.warnings ?? [],
      reminder_type: event.reminder_type ?? 'none',
      document_id: event.document_id ?? result.document.id,
    })),
  };
}

export const documentApi = {
  async analyze(file: File) {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('이미지 파일을 읽지 못했습니다.'));
      reader.readAsDataURL(file);
    });
    const data = dataUrl.split(',', 2)[1] ?? '';
    return api<RawAnalysis>('/documents/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        fileName: file.name,
        mimeType: file.type,
        data,
      }),
    }).then(normalizeAnalysis);
  },
  list: () => api<DocumentRecord[]>('/documents'),
  get: (id: number) => api<DocumentDetail>(`/documents/${id}`),
  update: (id: number, data: DocumentMetadataInput) =>
    api<DocumentRecord>(`/documents/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    }),
  reanalyze: (id: number) => api<RawAnalysis>(`/documents/${id}/reanalyze`, { method: 'POST' }).then(normalizeAnalysis),
  remove: (id: number) => api<void>(`/documents/${id}`, { method: 'DELETE' }),
};
