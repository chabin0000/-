/* @vitest-environment jsdom */
import { describe, expect, it } from 'vitest';
import { buildClassMapTransferItem } from './classMapTransfers';

describe('buildClassMapTransferItem', () => {
  it('maps an analyzed period to start_date and the actual due_date', () => {
    expect(
      buildClassMapTransferItem(
        {
          document_id: 1,
          subject: null,
          title: '여름방학',
          start_date: '2026-07-22',
          end_date: '2026-08-14',
          start_time: null,
          end_time: null,
          location: null,
          materials: null,
          target: null,
          description: '여름방학 기간',
          student_action: null,
          parent_action: null,
          fee: null,
          contact: null,
          reminder_type: 'none',
          confidence: 0.95,
          warnings: [],
        },
        'proposal',
      ),
    ).toMatchObject({
      start_date: '2026-07-22',
      due_date: '2026-08-14',
      target: 'proposal',
    });
  });

  it('keeps a one-day event as a due date without a separate start date', () => {
    const event = {
      document_id: 1,
      subject: null,
      title: '보고서 제출',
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
      reminder_type: 'none' as const,
      confidence: 0.9,
      warnings: [],
    };

    expect(buildClassMapTransferItem(event, 'personal')).toMatchObject({
      start_date: null,
      due_date: '2026-07-30',
    });
  });
});
