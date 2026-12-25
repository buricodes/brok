import type { AppRules, Rule } from '@shared/apps.ts';
import type { BotLook } from '@shared/usage.ts';
import { listed } from '@/lib/team.ts';

export const STOPS: { rule: Rule; label: string }[] = [
  { rule: 'always', label: 'Always' },
  { rule: 'ask', label: 'Ask me' },
  { rule: 'never', label: 'Never' },
];

const things = (count: number) => (count === 1 ? '1 thing' : `${count} things`);

export function sumUp({ tools, rules }: AppRules, bot: BotLook) {
  const count = (rule: Rule) => tools.filter(tool => rules[bot.id]?.[tool.id] === rule).length;
  const [always, ask, never] = [count('always'), count('ask'), count('never')];
  const parts = [
    always && `does ${things(always)} by itself`,
    ask && `asks before ${things(ask)}`,
    never && `never does ${things(never)}`,
  ].filter(part => typeof part === 'string');
  return `${bot.name} ${listed(parts)}.`;
}
