import { db, save } from '../../lib/store.ts';
import type { Agent } from '../../types/data.ts';
import { boxName } from './docker.ts';

export const findBot = (id: string) => db.agents[id];
export const sharesLogins = (name: string) =>
  Object.entries(db.agents).some(([id, bot]) => boxName(id) === name && !bot.privateLogins);

export function saveRenewal(bot: Agent, isAlone: boolean) {
  if (isAlone) bot.privateLogins = true;
  save();
}
