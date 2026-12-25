import type { Spot } from '@shared/composer.ts';
import { CrossIcon } from '@/components/files/CrossIcon.tsx';
import { cn } from '@/lib/cn.ts';
import { safeAddress } from '@/lib/safeAddress.ts';
import type { QuoteThing } from '../composer.ts';
import { spotInWords } from '../sending/message.ts';

interface RemoveProps {
  label: string;
  className: string;
  onRemove: () => void;
}

const RemoveButton = ({ label, className, onRemove }: RemoveProps) => (
  <button
    type="button"
    aria-label={label}
    onClick={onRemove}
    className={cn(
      'grid flex-none place-items-center rounded-half text-text-quiet *:size-12 hover:bg-fill hover:text-text focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-blue',
      className,
    )}
  >
    <CrossIcon />
  </button>
);

interface QuoteChipProps {
  quote: QuoteThing['quote'];
  onRemove: () => void;
}

export const QuoteChip = ({ quote: { who, text }, onRemove }: QuoteChipProps) => (
  <span
    aria-busy="false"
    title={text}
    className="quote-chip-motion relative inline-flex min-h-32 max-w-full flex-[0_0_100%] items-center gap-10 ps-13 text-small leading-22 text-text-soft before:absolute before:inset-y-6 before:start-0 before:w-3 before:rounded-mark before:bg-pink before:content-['']"
  >
    <span className="min-w-0 flex-1 truncate">
      <b className="me-4 font-semibold text-text">{who}</b>
      {` ${text}`}
    </span>
    <RemoveButton label="Remove this quote" className="size-32" onRemove={onRemove} />
  </span>
);

export const SpotChip = ({ spot, onRemove }: { spot: Spot; onRemove: () => void }) => (
  <span
    aria-busy="false"
    title={spotInWords(spot)}
    className="inline-flex max-w-320 items-center gap-6 self-center rounded-field bg-fill py-4 ps-6 pe-4 text-label leading-22"
  >
    {spot.icon && <img src={safeAddress(spot.icon) || undefined} alt="" className="size-16 flex-none" />}
    <span className="truncate">
      <b className="font-semibold">{spot.app}</b>
      {` ${spot.label || spot.role || ''}`}
    </span>
    <RemoveButton label="Remove" className="size-20" onRemove={onRemove} />
  </span>
);
