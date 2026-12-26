import { useId, type ReactNode } from 'react';
import type { WatchCondition } from '@shared/watches.ts';
import { cn } from '@/lib/cn.ts';
import { ChoiceField } from './ChoiceField.tsx';

export interface WatchChange {
  is?: string;
  value?: string;
  every?: number;
  then?: string;
  on?: boolean;
}

export interface Pace {
  m: number;
  say: string;
}

export interface Choices {
  id: string;
  cond: WatchCondition;
  conds: WatchCondition[];
  every: number;
  often: Pace[];
  then: string;
}

interface WatchChoicesProps {
  choices: Choices;
  onChange: (change: WatchChange) => Promise<boolean>;
}

const textOf = ({ value }: WatchCondition) => String(value ?? '');

export function WatchChoices({ choices, onChange }: WatchChoicesProps) {
  const { cond, conds, every, often, then } = choices;
  const field = useId();
  return (
    <ChoiceGrid>
      <ChoiceName>Tell me when</ChoiceName>
      <Chips
        label="Tell me when"
        chips={conds.map(one => ({
          text: one.say ?? '',
          isChosen: one.is === cond.is,
          onPress: () => onChange({ is: one.is, value: textOf(one) }),
        }))}
      />
      {['below', 'above'].includes(cond.is) && (
        <>
          <ChoiceName field={`${field}-value`}>Amount</ChoiceName>
          <ChoiceField
            key={cond.is}
            id={`${field}-value`}
            inputMode="decimal"
            value={textOf(cond)}
            isNarrow
            onSave={value => onChange({ is: cond.is, value })}
          />
        </>
      )}
      <ChoiceName>Look</ChoiceName>
      <Chips
        label="How often"
        chips={often.map(({ m, say }) => ({
          text: say,
          isChosen: m === every,
          onPress: () => onChange({ every: m }),
        }))}
      />
      <ChoiceName field={`${field}-then`}>Then</ChoiceName>
      <ChoiceField
        id={`${field}-then`}
        maxLength={400}
        placeholder="Only tell me. Or say what to do, such as check other shops"
        value={then}
        onSave={text => onChange({ then: text })}
      />
    </ChoiceGrid>
  );
}

export const ChoiceGrid = ({ isClose, children }: { isClose?: boolean; children: ReactNode }) => (
  <div
    className={cn(
      'grid items-start gap-2 ample:grid-cols-[92px_minmax(0,1fr)] ample:gap-x-12 ample:gap-y-8',
      isClose ? 'mt-8' : 'mt-16',
    )}
  >
    {children}
  </div>
);

interface ChoiceNameProps {
  field?: string;
  isTall?: boolean;
  children: string;
}

export function ChoiceName({ field, isTall, children }: ChoiceNameProps) {
  const className = cn('text-dim not-first:max-ample:mt-8', isTall ? 'leading-42' : 'leading-32');
  if (!field) return <span className={className}>{children}</span>;
  return (
    <label htmlFor={field} className={className}>
      {children}
    </label>
  );
}

interface Chip {
  text: string;
  isChosen: boolean;
  onPress: () => unknown;
}

function Chips({ label, chips }: { label: string; chips: Chip[] }) {
  return (
    <div>
      <div role="group" aria-label={label} className="flex flex-wrap gap-2">
        {chips.map(({ text, isChosen, onPress }, place) => (
          <button
            key={place}
            type="button"
            aria-pressed={isChosen}
            onClick={onPress}
            className={cn(
              'chip-motion min-h-32 rounded-field px-11 text-note wrap-anywhere active:scale-96',
              isChosen
                ? 'bg-chosen font-semibold text-brightest'
                : 'font-medium text-legend hover:text-brightest',
            )}
          >
            {text}
          </button>
        ))}
      </div>
    </div>
  );
}
