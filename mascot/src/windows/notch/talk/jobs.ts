import type { NotchBot, NotchNews } from '@shared/notch.ts';
import { startedAt } from '../conversation/talkRecord.ts';
import { brokIn } from '../state/bots.ts';

export interface TalkJobLine {
  id: string;
  bot: NotchBot;
  title: string;
  step: string;
}

const MOST_LINES = 4;

export const isBrokBusy = ({ working, main }: NotchNews) => working.some(({ id }) => id === main);

export function jobsIn(news: NotchNews): TalkJobLine[] {
  const lookups = (news.talk?.lookups ?? []).map(job => ({ ...job, bot: brokIn(news) }));
  const since = startedAt();
  const helpers = news.working
    .filter(bot => bot.id !== news.main && since > 0 && bot.startedAt >= since)
    .map(bot => ({ id: bot.id, bot, title: bot.name, step: bot.step }));
  return [...lookups, ...helpers].slice(0, MOST_LINES);
}
export const awaitsMore = (news: NotchNews) => isBrokBusy(news) || jobsIn(news).length > 0;
