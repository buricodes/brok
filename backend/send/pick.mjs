import { db, save } from '../store.mjs';
import * as Control from '../control.mjs';
import * as Engine from '../engine.mjs';
import { KINDS } from './kinds.mjs';

const REMEMBERED = 20;
const ROOM = 2;

const isMain = bot => bot.id === db.settings.mainAgentId;
const canGet = bot => bot.kind !== ROOM && !bot.hidden;
const about = bot => [bot.purpose, bot.title, bot.description, bot.name].filter(Boolean).join(' ');

export function team() {
  const running = Engine.runningIds();
  return Object.values(db.agents)
    .filter(canGet)
    .sort((a, b) => isMain(b) - isMain(a))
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

const past = kind => (db.settings.sentTo?.[kind] || []).filter(id => db.agents[id] && canGet(db.agents[id]));

function favourite(kind) {
  const counts = new Map();
  for (const id of past(kind)) counts.set(id, (counts.get(id) || 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0];
}

export function likelyBot(kind) {
  const bots = Object.values(db.agents).filter(canGet);
  const fitting = bots.find(bot => !isMain(bot) && KINDS[kind].fits.test(about(bot)));
  return favourite(kind) || fitting?.id || db.settings.mainAgentId || bots[0]?.id || '';
}

export function remember(kind, botId) {
  db.settings.sentTo ??= {};
  db.settings.sentTo[kind] = [botId, ...past(kind)].slice(0, REMEMBERED);
  save();
}
