import { useState } from 'react';
import { cn } from '@/lib/cn.ts';
import { fileAddress } from '@/lib/fileAddress.ts';

const START = 44;
const EDGE = 3;
const BEFORE_FADES = 14;
const NOW_FADES = 88;
const PICTURE = 'absolute inset-0 size-full object-cover';
const TAG =
  'proof-picture pointer-events-none absolute bottom-14 rounded-pill bg-picture-ink px-10 py-3 text-label font-medium text-white';

export const FRAME =
  'relative aspect-look w-full overflow-hidden rounded-panel bg-raised outline -outline-offset-1 outline-picture';

export function Compare({ before, now }: { before: string; now: string }) {
  const [place, setPlace] = useState(START);
  const line = Math.min(100 - EDGE, Math.max(EDGE, place));
  return (
    <div
      className={cn(
        FRAME,
        'focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-pink-soft',
      )}
    >
      <img src={fileAddress(now)} alt="Now" className={PICTURE} />
      <img
        src={fileAddress(before)}
        alt="Before this job"
        className={PICTURE}
        style={{ clipPath: `inset(0 ${100 - place}% 0 0)` }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 -ms-1 w-2 bg-picture-ink"
        style={{ left: `${line}%` }}
      >
        <span className="absolute top-1/2 -left-15 -mt-16 grid size-32 place-items-center rounded-half bg-picture-ink text-white">
          <svg viewBox="0 0 24 24" className="size-16 fill-none stroke-current stroke-2">
            <path d="M9 7l-5 5 5 5M15 7l5 5-5 5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </span>
      </span>
      <span aria-hidden="true" className={cn(TAG, 'left-14', place <= BEFORE_FADES && 'opacity-0')}>
        Before
      </span>
      <span aria-hidden="true" className={cn(TAG, 'right-14', place >= NOW_FADES && 'opacity-0')}>
        Now
      </span>
      <input
        type="range"
        min={0}
        max={100}
        value={place}
        aria-label="Slide between before and now"
        aria-valuetext={`${place}% before`}
        onChange={event => setPlace(Number(event.target.value))}
        className="absolute inset-0 m-0 size-full cursor-ew-resize opacity-0"
      />
    </div>
  );
}
