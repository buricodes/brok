import type { WatchDraft } from '@shared/watches.ts';

const inSentence = (text = '') => text.charAt(0).toLowerCase() + text.slice(1);

export function whatItWatches({ part, text, often, every, conds, cond }: WatchDraft, botName: string) {
  const now = text && part ? `It says “${text}” now. ` : '';
  const pace = inSentence(often.find(({ m }) => m === every)?.say);
  const when = inSentence(conds.find(({ is }) => is === cond.is)?.say);
  return `${now}${botName} looks ${pace} and tells you when: ${when}.`;
}
