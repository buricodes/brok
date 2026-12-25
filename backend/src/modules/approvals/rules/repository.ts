import { db, save } from '../../../lib/store.ts';
import * as Transcript from '../../../lib/transcript.ts';
import type { Rule } from '../types.ts';

export const allRules = () => (db.settings.botRules ??= []);
export const rulesFor = (agentId: string) =>
  allRules().filter(({ bots }) => !bots.length || bots.includes(agentId));
export const setRules = (rules: Rule[]) => {
  db.settings.botRules = rules;
};

export const oldChoices = () => db.settings.alwaysAllow || [];
export const setOldChoices = (keys: string[]) => {
  db.settings.alwaysAllow = keys;
};
export const oldInstructions = () => db.settings.autoReview;

export const bots = () => Object.values(db.agents).filter(({ kind }) => kind !== 2);
export const isBot = (id: string) => !!db.agents[id];
export const nameOf = (id: string) => db.agents[id]?.name || 'A Bot';

export const saveRules = () => save();
export function rulesChanged() {
  save();
  Transcript.emitStateChanged('', ['rules']);
}
