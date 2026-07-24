import { api } from './client';
import type { ClassMapTarget } from '../features/analysis/EventAnalysisCard';

export type ClassMapTransferItem = {
  title: string;
  subject: string;
  description: string;
  due_date: string;
  target: ClassMapTarget;
};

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
