import type { BotLook, Work } from '@shared/usage.ts';

const DELETED = 'Deleted';

export const botNamed = (work: Work | undefined, id: string, unknown = DELETED): BotLook =>
  work?.bots.find(bot => bot.id === id) ?? { id, name: unknown, color: 'gray', shape: '' };

export const isDeleted = (bot: BotLook) => bot.name === DELETED;
