/* @vitest-environment jsdom */
import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { ReviewPage } from './ReviewPage';

const analysisDraft = {
  document: {
    id: 1,
    original_file_name: 'notice.png',
    document_title: '여름방학 안내',
    document_type: '가정통신문',
    organization: '학교',
    grade: '1',
    class_name: '2',
    original_text: '7월 30일까지 과학 보고서를 제출합니다.',
    analysis_status: 'completed',
    warnings: [],
    extracted_event_count: 1,
    saved_event_count: 0,
    created_at: '2026-07-24T00:00:00Z',
    updated_at: '2026-07-24T00:00:00Z',
  },
  events: [
    {
      document_id: 1,
      subject: '과학',
      title: '과학 탐구 보고서',
      start_date: '2026-07-30',
      end_date: null,
      start_time: null,
      end_time: null,
      location: null,
      materials: null,
      target: null,
      description: '자료를 정리해 제출',
      student_action: null,
      parent_action: null,
      fee: null,
      contact: null,
      reminder_type: 'none',
      confidence: 0.92,
      warnings: [],
    },
  ],
  warnings: [],
  analysis_provider: 'gemini',
  analysis_mode: 'live',
  selected: [true],
};

describe('ReviewPage ClassMap handoff', () => {
  beforeEach(() => {
    sessionStorage.clear();
    sessionStorage.setItem('schoolmate.analysis-draft', JSON.stringify(analysisDraft));
    sessionStorage.setItem(
      'schoolmate.classmap-transfer',
      JSON.stringify({
        transferId: 'transfer-1',
        transferToken: 'secret-token-value-1234567890',
        returnUrl: 'https://suhang-moa-2026.web.app',
      }),
    );
  });

  it('sends only cards with an explicit ClassMap target', () => {
    render(
      <MemoryRouter initialEntries={['/review']}>
        <ReviewPage />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole('button', { name: '내 일정 추가' }));

    expect(screen.getByRole('button', { name: 'ClassMap으로 보내기' })).toBeEnabled();
    expect(screen.getByText('1개 전송 준비')).toBeInTheDocument();
  });
});
