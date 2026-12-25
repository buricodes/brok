import type { NotchBot, NotchNews } from '@shared/notch.ts';
import { faceFillOf } from '@/lib/faces/colors.ts';

export const botOf = ({ bots }: NotchNews, id?: string | null): NotchBot =>
  bots.find(bot => bot.id === id) ?? { id: id ?? '', name: 'Brok' };
export const brokIn = (news: NotchNews) => botOf(news, news.main);
export const colorIn = (news: NotchNews, bot: NotchBot) => faceFillOf(bot, news.main ?? '');
