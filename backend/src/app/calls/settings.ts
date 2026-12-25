import { db, now, save } from '../../lib/store.ts';
import * as Approvals from '../../modules/approvals/index.ts';
import { Roster } from '../../modules/bots/index.ts';
import { onCall } from './service.ts';
import type { ForBot } from './service.ts';

interface SettingsChange {
  autoReviewInstructions?: {
    isEnabled: boolean;
    allowInstructions: string[];
    blockInstructions: string[];
    approvalMode?: number;
  };
  userTimeZoneOverride?: string;
}
interface ApprovalAnswer {
  requestId: string;
  groupRequestIds?: string[];
  resolution: number;
}

const currentSettings = () => ({
  settings: {
    updatedAtMs: BigInt(db.settings.updatedAtMs ?? now()),
    hasSeenOnboarding: true,
    autoReviewInstructions: { ...Approvals.rules(), effectiveApprovalMode: Approvals.modeOf() },
    userTimeZoneOverride: db.settings.tzOverride ?? '',
    mainAgentId: Roster.ensureMainBot().id,
    termsSeenAtMs: BigInt(db.settings.termsSeenAtMs ?? now()),
  },
});

onCall('GetUserRuntimeSettings', currentSettings);
onCall('UpdateUserRuntimeSettings', (change: SettingsChange) => {
  const review = change.autoReviewInstructions;
  if (review)
    Object.assign(Approvals.rules(), {
      isEnabled: review.isEnabled,
      allowInstructions: [...review.allowInstructions],
      blockInstructions: [...review.blockInstructions],
      approvalMode: review.approvalMode || Approvals.rules().approvalMode,
    });
  if (change.userTimeZoneOverride !== undefined) db.settings.tzOverride = change.userTimeZoneOverride;
  db.settings.updatedAtMs = now();
  save();
  return currentSettings();
});
onCall('SetMainAgent', ({ agentId }: ForBot) => {
  if (db.agents[agentId]) db.settings.mainAgentId = agentId;
  save();
  return currentSettings();
});
onCall('ResolveAutoReviewApproval', ({ requestId, groupRequestIds, resolution }: ApprovalAnswer) => {
  for (const id of [requestId, ...(groupRequestIds || [])]) Approvals.resolve(id, resolution);
  return { dispatched: true };
});
