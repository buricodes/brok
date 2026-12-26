import { useState } from 'react';
import type { Rule, RuleLevel } from '@shared/rules.ts';
import type { BotLook } from '@shared/usage.ts';
import { Face } from '@/components/Face.tsx';
import { Icon } from '@/components/Icon.tsx';
import { cn } from '@/lib/cn.ts';
import { historyOf, listOfNames, wordsOfRule } from './ruleWords.ts';

const MOST_FACES = 4;
const LEVELS: Record<RuleLevel, { words: string; dot: string }> = {
  free: { words: 'Does not ask', dot: 'bg-level-free' },
  ask: { words: 'Asks you first', dot: 'bg-level-ask' },
  never: { words: 'Never', dot: 'bg-level-never' },
};

interface RuleRowProps {
  rule: Rule;
  bots: BotLook[];
  mainBot: string;
  isNew: boolean;
  onTurn: () => void;
  onRemove: () => void;
}

export function RuleRow({ rule, bots, mainBot, isNew, onTurn, onRemove }: RuleRowProps) {
  const [arrival] = useState(isNew ? 'animate-born' : 'animate-lift-row');
  const { title, quote } = wordsOfRule(rule);
  const who = rule.every ? 'Every Bot' : listOfNames(bots.map(bot => bot.name));
  return (
    <div
      data-delete="Delete rule"
      data-name={rule.does}
      className={cn(
        'grid min-h-62 grid-cols-[auto_minmax(0,1fr)_32px] items-center gap-14 border-b border-rule py-8 roomy:grid-cols-[88px_minmax(0,1fr)_auto_32px]',
        arrival,
      )}
    >
      <span className="flex *:not-first:-ms-9">
        {bots.slice(0, MOST_FACES).map(bot => (
          <Face key={bot.id} bot={bot} mainBot={mainBot} size={28} place={`${rule.id}-`} />
        ))}
      </span>
      <div>
        <b className="block font-strong wrap-anywhere">{title}</b>
        <small className="block text-note wrap-anywhere text-dim">{`${who}. ${historyOf(rule)}`}</small>
        {quote && <small className="block text-note wrap-anywhere text-muted">{quote}</small>}
      </div>
      <LevelButton rule={rule} onTurn={onTurn} />
      <button
        type="button"
        data-delete-button=""
        aria-label={`Remove the rule: ${rule.does}`}
        onClick={onRemove}
        className="grid size-32 place-items-center rounded-half text-dim transition-colors duration-120 hover:bg-ghost-hover hover:text-brightest"
      >
        <Icon name="close" className="size-14" />
      </button>
    </div>
  );
}

function LevelButton({ rule, onTurn }: Pick<RuleRowProps, 'rule' | 'onTurn'>) {
  const { words, dot } = LEVELS[rule.level];
  return (
    <button
      type="button"
      aria-label={`${rule.does}: ${words}. Click to change`}
      onClick={onTurn}
      className="level-motion flex min-h-34 min-w-118 items-center gap-8 rounded-button px-8 text-detail font-medium whitespace-nowrap text-muted hover:bg-chip-hover hover:text-brightest active:scale-96 max-roomy:col-start-2 max-roomy:row-start-2 max-roomy:-ms-8 max-roomy:justify-self-start"
    >
      <i className={cn('size-8 flex-none rounded-half transition-colors duration-200', dot)} />
      {words}
    </button>
  );
}
