import type { BotSettings } from '@shared/bots.ts';

export interface Choice<Value> {
  value: Value;
  label: string;
}

export const ACCESS: Choice<Exclude<BotSettings['access'], ''>>[] = [
  { value: 'ask', label: 'Ask first' },
  { value: 'auto', label: 'Ask if risky' },
  { value: 'full', label: 'Never ask' },
];
export const NOTIFY: Choice<BotSettings['notify']>[] = [
  { value: 'all', label: 'Everything' },
  { value: 'important', label: 'Important' },
  { value: 'mute', label: 'Nothing' },
];
export const REMINDERS: Choice<BotSettings['again']>[] = [
  { value: 'once', label: 'Remind once' },
  { value: 'daily', label: 'Every day' },
  { value: 'never', label: 'Never' },
];
export const FILMS: Choice<BotSettings['films']>[] = [
  { value: 'auto', label: 'When useful' },
  { value: 'ask', label: 'When I ask' },
  { value: 'never', label: 'Never' },
];
export const CHECKS: Choice<BotSettings['checks']>[] = [
  { value: 'auto', label: 'On' },
  { value: 'never', label: 'Off' },
];
export const POSTING: Choice<NonNullable<BotSettings['posting']>>[] = [
  { value: 'on', label: 'On' },
  { value: 'off', label: 'Off' },
];
export const LOGINS: Choice<BotSettings['logins']>[] = [
  { value: 'shared', label: 'Shared' },
  { value: 'private', label: 'Only its own' },
];

const NOTIFY_IN_WORDS: Record<BotSettings['notify'], string> = {
  all: 'Tells you about everything',
  important: 'Tells you about important things',
  mute: 'Keeps everything in the inbox',
};

export const accessOf = (bot: BotSettings) => bot.access || 'auto';

export function botInWords(bot: BotSettings, isPaused: boolean) {
  const access = ACCESS.find(({ value }) => value === accessOf(bot))?.label;
  return `${isPaused ? 'Paused. ' : ''}${access}. ${NOTIFY_IN_WORDS[bot.notify]}.`;
}
