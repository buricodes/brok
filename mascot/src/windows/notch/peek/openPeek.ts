import { reopenCard } from '../card/cardActions.ts';
import { startTalk } from '../conversation/startTalk.ts';
import { notch } from '../state/NotchStore.ts';
import { peek } from './Peek.ts';
import { botInKey, peekInk } from './peekWords.ts';

export function openPeek(key: string) {
  if (!peekInk(notch.state, key)) return startTalk();
  const id = botInKey(key);
  const { pending, news } = notch.state;
  const isAsking = pending.some(({ botId }) => botId === id);
  const isWorking = news.working.some(bot => bot.id === id);
  peek.noteOpened();
  notch.change({ isHovering: true, botView: isWorking && !isAsking ? id : null });
  if (key === 'card') reopenCard();
}
