import { botOf, colorIn } from '../state/bots.ts';
import type { NotchState } from '../state/types.ts';

export const botInKey = (key: string) => (key.startsWith('bot:') ? key.slice(4) : '');

export function peekInk({ news, pending, unread, card }: NotchState, key: string) {
  const id = botInKey(key);
  if (id) {
    if (pending.some(({ botId }) => botId === id)) return '#FFB224';
    const job = news.working.find(bot => bot.id === id);
    return job ? colorIn(news, job) : '';
  }
  if (key === 'needs') return pending.length ? '#FFB224' : '';
  if (key === 'new') return unread ? '#2A8CFF' : '';
  if (key === 'next') return news.next ? colorIn(news, botOf(news, news.next.botId)) : '';
  if (key === 'card') return card && !card.isOpen ? '#ff7fbf' : '';
  return '';
}
