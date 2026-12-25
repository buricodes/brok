import { READY } from '../bots/index.ts';
import type { HelperBot } from './types.ts';

export const MOST = 3;
export const needsMail = (bot: HelperBot) => bot.apps.some(app => app.icon === 'mail');

export const outline = (bot: HelperBot) => ({
  id: bot.id,
  name: bot.name,
  shape: bot.shape,
  color: bot.color,
  purpose: bot.purpose,
  what: bot.what,
  first: bot.first,
  apps: bot.apps,
  mail: needsMail(bot),
  made: !!bot.made,
  because: bot.because || '',
});

export const topics = () =>
  READY.map(bot => ({
    id: bot.id,
    name: bot.name,
    shape: bot.shape,
    color: bot.color,
    topic: bot.topic,
    words: bot.words.source,
  }));

export function find(text: string, { picked = [], off = [] }: { picked?: string[]; off?: string[] } = {}) {
  const found = READY.flatMap(bot => {
    if (off.includes(bot.id)) return [];
    const hit = bot.words.exec(text);
    if (hit) return [{ bot, because: hit[0], at: hit.index }];
    return picked.includes(bot.id) ? [{ bot, because: '', at: Infinity }] : [];
  });
  return found
    .sort((a, b) => (a.at === b.at ? 0 : a.at - b.at))
    .map(({ bot, because }) => ({ ...bot, because }));
}
