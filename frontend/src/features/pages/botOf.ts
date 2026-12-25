import type { BotLook } from '@shared/usage.ts';

export const botOf = (bots: BotLook[], id: string): BotLook =>
  bots.find(bot => bot.id === id) ?? { id, name: 'Bot', color: '', shape: '' };
