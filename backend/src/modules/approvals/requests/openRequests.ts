import * as Transcript from '../../../lib/transcript.ts';
import type { Approval, ApprovalRow, ApprovalStatus, Offer } from '../types.ts';

export interface OpenRequest {
  resolve: (status: ApprovalStatus) => void;
  agentId: string;
  row: ApprovalRow;
  offer?: Offer | null;
}

export const openRequests = new Map<string, OpenRequest>();

export function changeCard(agentId: string, row: ApprovalRow, change: Partial<Approval>) {
  const { message } = row.body;
  Transcript.update(agentId, row, {
    message: { ...message, approval: { ...message.approval, ...change } },
  });
}
