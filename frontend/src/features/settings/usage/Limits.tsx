import { useQueryClient } from '@tanstack/react-query';
import { limitsSchema } from '@shared/usage.ts';
import { getFromBrok, postToBrok } from '@/lib/api.ts';
import { doneSchema } from '@/lib/saving.ts';
import { AmountField } from '../AmountField.tsx';
import { SettingRow } from '../SettingRow.tsx';
import { SettingsSection } from '../SettingsSection.tsx';
import { dollars } from './format.ts';
import { UnusualUseRow } from './UnusualUseRow.tsx';
import { WaitingLimits } from './WaitingUsage.tsx';
import { LIMITS, useLimits } from './useUsage.ts';

const PERIODS = ['day', 'month'] as const;
type Period = (typeof PERIODS)[number];

interface LimitsProps {
  onSaid: (message: string) => void;
}

export function Limits({ onSaid }: LimitsProps) {
  const queries = useQueryClient();
  const { data: limits, error } = useLimits();
  if (!limits) return error ? null : <WaitingLimits />;
  const { spent, ...caps } = limits.caps;

  async function save(period: Period, typed: string) {
    await postToBrok('/brok/bots/caps', { [period]: typed }, doneSchema);
    onSaid('Limits saved');
    const saved = await queries.fetchQuery({
      queryKey: LIMITS,
      queryFn: () => getFromBrok('/brok/bots', limitsSchema),
    });
    return saved.caps[period];
  }

  return (
    <SettingsSection title="Limits">
      <SettingRow
        title="Most your Bots can use"
        note={`Used today ${dollars(spent.day)}, this month ${dollars(spent.month)}. At the limit they stop until the next day or month. Brok keeps answering you.`}
      >
        {PERIODS.map(period => (
          <AmountField
            key={period}
            text={`A ${period}`}
            amount={caps[period]}
            placeholder="No limit"
            onSave={typed => save(period, typed)}
            onProblem={onSaid}
            className="w-84 tabular-nums"
          />
        ))}
      </SettingRow>
      <UnusualUseRow onProblem={onSaid} />
    </SettingsSection>
  );
}
