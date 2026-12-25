import type { ByFamily } from './types.ts';

export const CLAUDE: ByFamily = {
  opus: 'claude-opus-5-6',
  sonnet: 'claude-sonnet-5-6',
  haiku: 'claude-haiku-5-5',
};
export const NAMES: ByFamily = { opus: 'Opus 5.6', sonnet: 'Sonnet 5.6', haiku: 'Haiku 5.5' };

export const knownFamily = (name: string | undefined) => (NAMES[name!] ? name! : '');
export const familyOf = (model: string) =>
  Object.keys(CLAUDE).find(family => String(model).includes(family)) || '';
