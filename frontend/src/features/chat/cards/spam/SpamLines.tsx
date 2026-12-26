import type { CSSProperties } from 'react';
import type { SpamFinds } from '@shared/foundMail.ts';
import { cn } from '@/lib/cn.ts';

const TIP =
  'pointer-events-none absolute bottom-full z-1 mb-8 max-w-280 truncate rounded-button bg-spam-tip px-9 py-5 text-label text-text opacity-0 shadow-spam-tip transition-opacity duration-100 group-hover/line:opacity-100';

interface SpamLinesProps extends Pick<SpamFinds, 'lines' | 'real'> {
  pointed: string;
  onPoint: (email: string) => void;
}

function sideOf(place: number, count: number) {
  const share = place / count;
  if (share < 0.25) return 'start-0';
  return share > 0.75 ? 'end-0' : 'start-1/2 -translate-x-1/2';
}

export const SpamLines = ({ lines, real, pointed, onPoint }: SpamLinesProps) => (
  <div aria-hidden="true" className="mt-16 mb-6 flex h-74 items-end" onPointerLeave={() => onPoint('')}>
    {lines.map(({ subject, email }, place) => {
      const found = real.find(mail => mail.email === email);
      return (
        <span
          key={place}
          onPointerEnter={() => onPoint(email ?? '')}
          style={{ '--place': place } as CSSProperties}
          className="group/line relative flex min-w-0 flex-1 justify-center pt-4"
        >
          <i
            className={cn(
              'spam-line-motion block w-4 max-w-2/3 origin-bottom rounded-line',
              found
                ? 'h-60 group-data-new/found:animate-real-line'
                : 'h-26 group-data-new/found:animate-spam-line bg-spam group-hover/line:bg-spam-near',
              found && (found.place === 'inbox' ? 'bg-text' : 'bg-pink-soft group-hover/line:bg-real-near'),
              found && pointed === email && 'drop-shadow-near-line',
            )}
          />
          <span className={cn(TIP, 'w-max', sideOf(place, lines.length))}>
            {found ? found.sender : subject || 'No subject'}
          </span>
        </span>
      );
    })}
  </div>
);
