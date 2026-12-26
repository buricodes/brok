import type { CSSProperties } from 'react';
import type { Bill } from '@shared/foundMail.ts';
import { Icon } from '@/components/Icon.tsx';
import { cn } from '@/lib/cn.ts';
import type { BillLook } from './BillBar.tsx';
import { dueWords, inMoney } from './billWords.ts';

interface BillRowProps {
  bill: Bill;
  place: number;
  look: BillLook;
  isNext: boolean;
  isSaved: boolean;
  hasCurrency: boolean;
  now: number;
  onPoint: () => void;
  onSave: () => void;
}

export function BillRow({
  bill,
  place,
  look,
  isNext,
  isSaved,
  hasCurrency,
  now,
  onPoint,
  onSave,
}: BillRowProps) {
  const { sender, what, amount, currency, due, file, isUnproven } = bill;
  return (
    <li
      onPointerEnter={onPoint}
      style={{ '--place': place } as CSSProperties}
      className={cn(
        'writing-motion grid min-h-44 group-data-new/found:animate-bill-row grid-cols-bill-small items-center gap-x-12 py-6 @card:grid-cols-bill',
        place > 0 && 'border-0 border-t border-solid border-rule',
        look === 'other' && 'opacity-38',
      )}
    >
      <span className="min-w-0 wrap-anywhere">
        <b className="font-medium text-text">{sender}</b> <span className="text-dim">{what}</span>
      </span>
      <span
        className={cn(
          'row-start-2 text-control @card:row-start-auto',
          isNext ? 'text-pink-soft' : 'text-dim',
        )}
      >
        {dueWords(due, now, isNext)}
      </span>
      <span className="col-start-2 row-start-1 text-end font-medium whitespace-nowrap tabular-nums @card:col-start-auto @card:row-start-auto">
        <small className={hasCurrency ? 'pe-5 text-label font-normal text-dim' : 'unseen'}>{currency}</small>
        {inMoney(amount)}
        {isUnproven && (
          <small className="block text-label font-normal text-pink-soft">check the amount</small>
        )}
      </span>
      {file && (
        <button
          type="button"
          aria-label={isSaved ? `${what} is in Downloads` : `Save ${what}`}
          title={isSaved ? 'In Downloads' : 'Save in Downloads'}
          onClick={onSave}
          className={cn(
            'press-motion col-start-3 row-span-2 row-start-1 grid size-34 place-items-center rounded-half hover:bg-fill active:scale-96 @card:col-start-auto @card:row-span-1 @card:row-start-auto',
            isSaved ? 'text-pink-soft' : 'text-muted hover:text-brightest',
          )}
        >
          <Icon
            key={String(isSaved)}
            name={isSaved ? 'tick' : 'save'}
            className="size-17 animate-lift-quick"
          />
        </button>
      )}
    </li>
  );
}
