import { useState, type CSSProperties } from 'react';
import type { Bill } from '@shared/foundMail.ts';
import { lookAddress } from '@/lib/chatFiles.ts';
import { cn } from '@/lib/cn.ts';

const POINTED_SHARE = 1.35;
const PART =
  'bill-part-motion relative h-84 min-w-6 basis-0 group-data-new/found:animate-bill-picture overflow-hidden rounded-small bg-button first:rounded-s-panel last:rounded-e-panel';

export type BillLook = 'still' | 'pointed' | 'other';

interface BillBarProps {
  bills: Bill[];
  lookOf: (place: number) => BillLook;
  onPoint: (place: number | null) => void;
  onOpen: (file: string) => void;
}

export const BillBar = ({ bills, lookOf, onPoint, onOpen }: BillBarProps) => (
  <div className="my-14 flex gap-4">
    {bills.map((bill, place) => {
      const look = lookOf(place);
      const { file, amount, what, sender } = bill;
      const part = {
        className: cn(PART, look === 'other' && 'opacity-38'),
        style: {
          '--place': place,
          flexGrow: amount * (look === 'pointed' ? POINTED_SHARE : 1),
        } as CSSProperties,
        onPointerEnter: () => onPoint(place),
      };
      if (!file) return <span key={place} {...part} />;
      return (
        <button
          key={place}
          type="button"
          aria-label={`Open ${what} from ${sender}`}
          onFocus={() => onPoint(place)}
          onBlur={() => onPoint(null)}
          onClick={() => onOpen(file)}
          {...part}
        >
          <FirstPage file={file} isPointed={look === 'pointed'} />
        </button>
      );
    })}
  </div>
);

function FirstPage({ file, isPointed }: { file: string; isPointed: boolean }) {
  const [isMissing, setIsMissing] = useState(false);
  if (isMissing) return null;
  return (
    <img
      src={lookAddress(file, true)}
      alt=""
      onError={() => setIsMissing(true)}
      className={cn(
        'bill-look-motion absolute inset-s-0 top-0 h-220 w-380 max-w-none origin-top-left object-cover object-top',
        isPointed && 'motion-safe:scale-108',
      )}
    />
  );
}
