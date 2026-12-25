import { db, now, save } from '../../lib/store.ts';
import type { Agent } from '../../types/data.ts';

const LONGEST_PERSONA = 4000;
const KEPT_PERSONAS = 10;

const sameName = (bot: Agent, name: string) => bot.name.toLowerCase() === name.toLowerCase();

export const isMainBot = (agentId: string) => agentId === db.settings.mainAgentId;
export const botById = (id: string) => db.agents[id];
export const botNamed = (name: string) => Object.values(db.agents).find(bot => sameName(bot, name));
export const findBot = (idOrName: string) => botById(idOrName) || botNamed(String(idOrName));
export const otherBots = (agentId: string) => Object.values(db.agents).filter(({ id }) => id !== agentId);

export function savePersona(bot: Agent, persona: string) {
  if (bot.persona)
    bot.personaHistory = [...(bot.personaHistory ?? []), { text: bot.persona, at: now() }].slice(
      -KEPT_PERSONAS,
    );
  bot.persona = persona.slice(0, LONGEST_PERSONA);
  bot.updatedAtMs = now();
  save();
}
