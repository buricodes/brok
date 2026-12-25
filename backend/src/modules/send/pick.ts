import { db, save } from '../../lib/store.ts';
import { Control } from '../bots/index.ts';
import * as Engine from '../engine/index.ts';
import { KINDS } from './kinds.ts';
import type { Agent } from '../../types/data.ts';
import type { Kind } from './types.ts';

const REMEMBERED = 20;
const ROOM = 2;

const isMain = (bot: Agent) => bot.id === db.settings.mainAgentId;
const canGet = (bot: Agent) => bot.kind !== ROOM && !bot.hidden;
const about = (bot: Agent) => [bot.purpose, bot.title, bot.description, bot.name].filter(Boolean).join(' ');

export function team() {
  const running = Engine.runningIds();
  return Object.values(db.agents)
    .filter(canGet)
    .sort((a, b) => (isMain(b) as unknown as number) - (isMain(a) as unknown as number))
    .map(bot => ({
      id: bot.id,
      name: bot.name,
      shape: bot.avatarShape || '',
      color: bot.faceColor || bot.avatarColor || '',
      main: isMain(bot),
      paused: Control.isPaused(bot.id),
      busy: running.includes(bot.id),
    }));
}

const past = (kind: Kind) =>
  (db.settings.sentTo?.[kind] || []).filter(id => db.agents[id] && canGet(db.agents[id]));

function favourite(kind: Kind) {
  const counts = new Map<string, number>();
  for (const id of past(kind)) counts.set(id, (counts.get(id) || 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
}

export function likelyBot(kind: Kind) {
  const bots = Object.values(db.agents).filter(canGet);
  const fitting = bots.find(bot => !isMain(bot) && KINDS[kind].fits.test(about(bot)));
  return favourite(kind) || fitting?.id || db.settings.mainAgentId || bots[0]?.id || '';
}

export function remember(kind: Kind, botId: string) {
  db.settings.sentTo ??= {};
  db.settings.sentTo[kind] = [botId, ...past(kind)].slice(0, REMEMBERED);
  save();
}
