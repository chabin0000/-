// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { documentApi } from './documents';

describe('documentApi.analyze', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
  });

  it('sends image bytes as JSON instead of multipart form data', async () => {
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({
        document: {
          id: 1,
          original_file_name: 'notice.png',
          document_title: null,
          document_type: null,
          organization: null,
          grade: null,
          class_name: null,
          original_text: '',
          analysis_status: 'needs_review',
          warnings: [],
          extracted_event_count: 0,
          saved_event_count: 0,
          created_at: '2026-07-24T00:00:00.000Z',
          updated_at: '2026-07-24T00:00:00.000Z',
        },
        events: [],
        warnings: [],
        analysis_provider: 'gemini',
        analysis_mode: 'live',
      }), { status: 201, headers: { 'Content-Type': 'application/json' } }),
    );

    await documentApi.analyze(new File(['image'], 'notice.png', { type: 'image/png' }));

    const options = fetchMock.mock.calls[0]?.[1];
    expect(options?.headers).toEqual({ 'Content-Type': 'application/json' });
    expect(JSON.parse(String(options?.body))).toMatchObject({
      fileName: 'notice.png',
      mimeType: 'image/png',
    });
  });
});
