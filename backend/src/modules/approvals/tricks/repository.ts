import { db, save } from '../../../lib/store.ts';
import type { BlockedSite, HarmlessText, TrickRow } from '../types.ts';

interface FoundWarning {
  agentId: string;
  row: TrickRow;
}

export const nameOf = (agentId: string) => db.agents[agentId]?.name || 'A Bot';

export const blockedSites = () => db.settings.blockedSites || [];
export const setBlockedSites = (sites: BlockedSite[]) => {
  db.settings.blockedSites = sites;
};
export const harmlessTexts = () => (db.settings.harmless ??= []);
export const setHarmlessTexts = (texts: HarmlessText[]) => {
  db.settings.harmless = texts;
};
export const saveAnswer = () => save();

export function findWarning(id: string): FoundWarning | null {
  for (const [agentId, rows] of Object.entries(db.transcripts)) {
    const row = (rows as TrickRow[]).findLast(
      ({ entryId, body }) => entryId === id || body.message?.trick?.id === id,
    );
    if (row?.body.message?.trick) return { agentId, row };
  }
  return null;
}
