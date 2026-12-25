import { db, save, now } from '../../../lib/store.ts';
import type { Routine } from '../../routines/types.ts';

const today = () => new Date().toDateString();

export const mainBotId = () => db.settings.mainAgentId!;

export const lastBriefAt = () => db.lastBriefAt || 0;
export const wasBriefedToday = () => db.lastBriefDay === today();
export const noteBriefDay = () => {
  db.lastBriefDay = today();
};
export function noteBriefMade() {
  db.lastBriefAt = now();
  save();
}
export const saveDaily = () => save();

export const hadIdeasToday = () => db.lastIdeasDay === today();
export function noteIdeasDay() {
  db.lastIdeasDay = today();
  save();
}

export const chatRows = () => Object.values(db.transcripts || {}).flat();
export const activeRoutines = () =>
  Object.values(db.routines || {}).filter(({ isEnabled }: Routine) => isEnabled);
