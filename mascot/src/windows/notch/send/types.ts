import type { NotchBot } from '@shared/notch.ts';

export type SendView =
  | { mode: 'drop' }
  | { mode: 'card'; height: number }
  | { mode: 'failed'; text: string }
  | { mode: 'sent'; bot: NotchBot; busy?: boolean };
export type SendNews = SendView | { mode: 'dropEnd' };
