import type { Day } from '@shared/day.ts';
import { Section } from '../parts/Section.tsx';
import { length } from '../words.ts';

export function Watched({ videos }: { videos: NonNullable<Day['videos']> }) {
  return (
    <Section title="What you watched">
      <div className="mt-10 flex flex-col">
        {videos.map(({ title, site, min }) => (
          <div
            key={`${site}|${title}`}
            className="-mx-8 grid min-h-48 grid-cols-[30px_minmax(0,1fr)_auto_minmax(64px,auto)] items-center gap-12 rounded-row px-8 py-4 hover:bg-fill-faint"
          >
            <span className="min-w-0">
              <b className="block truncate text-day-words font-medium">{title}</b>
              <small className="block truncate text-day-label text-text-quiet">{site}</small>
            </span>
            <span className="ms-auto text-day-note whitespace-nowrap text-text-quiet tabular-nums">
              {length(min)}
            </span>
          </div>
        ))}
      </div>
    </Section>
  );
}
