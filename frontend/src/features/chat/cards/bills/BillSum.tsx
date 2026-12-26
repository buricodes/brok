import type { Bill } from '@shared/foundMail.ts';
import { useCounted } from '@/lib/useCounted.ts';
import { inMoney, sumsOf } from './billWords.ts';

export function BillSum({ bills, pointed }: { bills: Bill[]; pointed?: Bill }) {
  const [main = { currency: '', amount: 0 }, ...others] = pointed ? [pointed] : sumsOf(bills);
  const shown = useCounted(main.amount);
  return (
    <p className="m-0 flex flex-wrap items-baseline gap-x-8 text-sum font-semibold tracking-title tabular-nums">
      <span className="text-currency font-medium tracking-normal text-dim">{main.currency}</span>
      <span>{inMoney(shown)}</span>
      {others.map(({ currency, amount }) => (
        <span key={currency} className="text-currency font-medium tracking-normal text-dim">
          {`and ${currency} ${inMoney(amount)}`}
        </span>
      ))}
    </p>
  );
}
