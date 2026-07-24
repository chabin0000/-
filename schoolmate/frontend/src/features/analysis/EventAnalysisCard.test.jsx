/* @vitest-environment jsdom */
import '@testing-library/jest-dom/vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { EventAnalysisCard } from './EventAnalysisCard';

const event = {
  document_id: 1,
  subject: '과학',
  title: '탐구 보고서',
  start_date: '2026-07-30',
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
  confidence: 0.9,
  warnings: [],
};

describe('EventAnalysisCard ClassMap target', () => {
  it('keeps the existing card and lets the student choose one ClassMap target', () => {
    const onTarget = vi.fn();
    render(
      <EventAnalysisCard
        index={0}
        value={event}
        selected
        target={null}
        onSelected={vi.fn()}
        onTarget={onTarget}
        onChange={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: '내 일정 추가' }));
    fireEvent.click(screen.getByRole('button', { name: '반 일정 제안' }));

    expect(onTarget.mock.calls).toEqual([['personal'], ['proposal']]);
    expect(screen.getByDisplayValue('탐구 보고서')).toBeInTheDocument();
  });
});
