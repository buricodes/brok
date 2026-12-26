import type { SkillVersion } from '@shared/skillStory.ts';
import { cn } from '@/lib/cn.ts';
import { versionName, versionTime } from './words.ts';

interface VersionsProps {
  versions: SkillVersion[];
  chosen: number;
  onChoose: (version: number) => void;
}

const DOT = cn(
  'before:version-dot-motion before:relative before:z-1 before:mx-auto before:size-10 before:rounded-half',
  'before:shadow-stop',
);
const ROAD =
  'not-last:after:absolute not-last:after:top-1/2 not-last:after:left-10 not-last:after:h-full not-last:after:w-2 not-last:after:bg-road';

export function Versions({ versions, chosen, onChoose }: VersionsProps) {
  const newestFirst = versions.map((version, place) => ({ ...version, place })).reverse();
  return (
    <nav
      aria-label="Versions"
      className="flex max-h-232 flex-col self-start overflow-auto overscroll-contain ps-4 [scrollbar-width:none] broad:sticky broad:top-0 broad:max-h-versions"
    >
      {newestFirst.map(({ at, place }) => (
        <button
          key={place}
          type="button"
          aria-pressed={place === chosen}
          onClick={() => onChoose(place)}
          className={cn(
            'relative grid min-h-56 grid-cols-[22px_minmax(0,1fr)] items-center gap-12 py-6 pr-8 text-start text-option leading-19 font-medium transition-colors duration-120',
            DOT,
            ROAD,
            place === chosen
              ? 'text-brightest before:scale-130 before:bg-pink'
              : 'text-muted before:bg-share-4 hover:text-brightest hover:before:bg-caption',
          )}
        >
          <span>
            {place === versions.length - 1 ? 'Now' : versionName(place)}
            <small className="block text-action leading-19 font-normal text-axis">{versionTime(at)}</small>
          </span>
        </button>
      ))}
    </nav>
  );
}
