import type { BotSettings } from '@shared/bots.ts';
import { AmountField } from '../AmountField.tsx';
import { BotLine } from './BotLine.tsx';
import type { BotActions } from './useBots.ts';

const PERIODS = [
  { period: 'day', field: 'capDay' },
  { period: 'month', field: 'capMonth' },
] as const;
type Period = (typeof PERIODS)[number];

const exactDollars = (amount: number) => `$${amount.toFixed(2)}`;

interface SpendingLimitProps {
  bot: BotSettings;
  actions: BotActions;
  onSaid: (message: string) => void;
}

export function SpendingLimit({ bot, actions, onSaid }: SpendingLimitProps) {
  async function save({ period, field }: Period, typed: string) {
    const input = field === 'capDay' ? { capDay: typed } : { capMonth: typed };
    const saved = await actions.saveTyped(bot.id, input, 'Limit saved');
    return saved?.cap[period] ?? 0;
  }
  const { day, month } = bot.spent;
  return (
    <BotLine
      title="Spending limit"
      note={`Used today ${exactDollars(day)}, this month ${exactDollars(month)}`}
    >
      {PERIODS.map(one => (
        <AmountField
          key={one.period}
          text={`A ${one.period}`}
          label={`Limit a ${one.period}`}
          amount={bot.cap[one.period]}
          placeholder="None"
          onSave={typed => save(one, typed)}
          onProblem={onSaid}
          className="w-72"
        />
      ))}
    </BotLine>
  );
}
