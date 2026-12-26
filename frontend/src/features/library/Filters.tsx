import type { ReactNode } from 'react';
import { cn } from '@/lib/cn.ts';
import { countOf } from './look.ts';
import { KINDS, type FolderWay, type KindChoice } from './sorting.ts';

export function PinkButton({
  onClick,
  children,
  className,
}: {
  onClick: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'min-h-32 rounded-button px-8 font-medium text-pink-soft hover:text-link-hover',
        className,
      )}
    >
      {children}
    </button>
  );
}

interface KindFilterProps {
  chosen: KindChoice;
  countKind: (kind: KindChoice) => number;
  onChoose: (kind: KindChoice) => void;
}

export function KindFilter({ chosen, countKind, onChoose }: KindFilterProps) {
  const counted = KINDS.map(([kind, title]) => ({ kind, title, count: countKind(kind) }));
  return counted
    .filter(({ kind, count }) => count || kind === 'all' || kind === chosen)
    .map(({ kind, title, count }) => (
      <button
        key={kind}
        type="button"
        aria-pressed={kind === chosen}
        onClick={() => onChoose(kind)}
        className={cn(
          'min-h-34 rounded-button px-10 transition-[color] duration-120 ease-[ease]',
          kind === chosen
            ? 'font-semibold text-brightest underline decoration-pink decoration-2 underline-offset-7'
            : 'font-medium text-dim hover:text-brightest',
        )}
      >
        {`${title} `}
        <small className="text-label leading-20 font-normal text-count tabular-nums">
          {count.toLocaleString('en-GB')}
        </small>
      </button>
    ));
}

interface WayFilterProps {
  ways: [FolderWay, string][];
  chosen: FolderWay;
  onChoose: (way: FolderWay) => void;
}

export function WayFilter({ ways, chosen, onChoose }: WayFilterProps) {
  return (
    <div role="group" aria-label="Folders by" className="flex flex-wrap items-center gap-2">
      <span className="me-6 text-note leading-20 text-axis">Folders by</span>
      {ways.map(([way, title]) => (
        <button
          key={way}
          type="button"
          aria-pressed={way === chosen}
          onClick={() => onChoose(way)}
          className={cn(
            'min-h-32 rounded-button px-9 text-note leading-20 font-medium transition-colors duration-120 ease-[ease]',
            way === chosen ? 'bg-track-soft text-brightest' : 'text-dim hover:text-brightest',
          )}
        >
          {title}
        </button>
      ))}
    </div>
  );
}

interface OpenFolderProps {
  name: string;
  count: number;
  isSetAside: boolean;
  onLeave: () => void;
}

export function OpenFolder({ name, count, isSetAside, onLeave }: OpenFolderProps) {
  return (
    <>
      <div className="flex animate-lift-quick flex-wrap items-baseline gap-x-12 gap-y-4 motion-reduce:animate-none">
        <PinkButton onClick={onLeave} className="-ms-8">
          All folders
        </PinkButton>
        <h2 className="m-0 text-folder font-semibold tracking-folder wrap-anywhere">{name}</h2>
        <small className="text-note leading-20 text-axis">{countOf(count)}</small>
      </div>
      {isSetAside && (
        <p className="m-0 mt-6 text-note leading-20 text-axis">
          Your Bots looked at these and chose not to use them.
        </p>
      )}
    </>
  );
}
