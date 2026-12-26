import { Fragment } from 'react';
import { cn } from '@/lib/cn.ts';
import type { Place, SettingsFrame } from './frame.ts';

const ROW = 36;
const GROUP = 28;
const NEAR_LIMIT = 80;

function distanceTo(page: string, places: Place[]) {
  const index = places.findIndex(({ id }) => id === page);
  return index * ROW + places.slice(0, index + 1).filter(({ group }) => group).length * GROUP;
}

interface PlaceListProps {
  frame: SettingsFrame;
  onGo: (place: string) => void;
}

export function PlaceList({ frame: { page, places, weekUsed }, onGo }: PlaceListProps) {
  return (
    <div className="relative">
      <div
        style={{ transform: `translateY(${distanceTo(page, places)}px)` }}
        className="absolute inset-x-0 top-0 h-34 rounded-button bg-glide transition-transform duration-250 ease-glide"
      />
      {places.map(place => (
        <Fragment key={place.id}>
          {place.group && (
            <div className="flex h-28 items-end px-10 pb-5 text-group text-axis">{place.group}</div>
          )}
          <PlaceButton
            place={place}
            isOpen={place.id === page}
            weekUsed={place.id === 'usage' && weekUsed >= NEAR_LIMIT ? weekUsed : undefined}
            onClick={() => onGo(place.id)}
          />
        </Fragment>
      ))}
    </div>
  );
}

interface PlaceButtonProps {
  place: Place;
  isOpen: boolean;
  weekUsed: number | undefined;
  onClick: () => void;
}

function PlaceButton({ place, isOpen, weekUsed, onClick }: PlaceButtonProps) {
  return (
    <button
      type="button"
      aria-current={isOpen ? 'page' : undefined}
      onClick={onClick}
      className={cn(
        'relative mb-2 flex h-34 w-full items-center gap-10 rounded-button px-10 transition-[color] duration-120 ease-[ease] hover:text-brightest',
        isOpen ? 'text-brightest' : 'text-nav',
      )}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="size-16 flex-none"
      >
        <path d={place.drawing} />
      </svg>
      {place.name}
      {weekUsed !== undefined && (
        <span className="ms-auto text-group text-near-limit tabular-nums">{`${weekUsed}%`}</span>
      )}
    </button>
  );
}
