import { db } from '../../lib/store.ts';

export const botOf = (agentId: string) => db.agents[agentId];
export const nameOf = (agentId: string) => db.agents[agentId]?.name || 'Brok';
export const accessOf = (agentId: string) => db.agents[agentId]?.access;
export const rowsOf = (agentId: string) => db.transcripts[agentId] ?? [];
export const allChats = () => Object.entries(db.transcripts);

export const reviewSettings = () =>
  (db.settings.autoReview ??= {
    isEnabled: true,
    allowInstructions: [],
    blockInstructions: [],
    approvalMode: 1,
  });
export const alwaysAllowed = () => (db.settings.alwaysAllow ??= []);
