import type { TeamPart } from '@shared/postedCards.ts';
import { cn } from '@/lib/cn.ts';
import type { ChatAround } from '../../chat.ts';
import { OutsidePhoto } from '../shared/OutsidePhoto.tsx';
import { useChanged } from '../shared/useChanged.ts';
import { PartLine } from './PartLine.tsx';

export function PlacePart({ part, around }: { part: TeamPart; around: ChatAround }) {
  const { isDone, title, picture } = part;
  const isNews = useChanged(isDone);
  return (
    <div className="relative h-318 overflow-hidden rounded-bubble bg-map">
      <OutsidePhoto
        address={picture}
        name={title ?? part.job}
        isLarge
        className={cn('team-photo size-full', !isDone && 'scale-108 blur-unsure saturate-50')}
      />
      <span aria-hidden="true" className="team-shade absolute inset-x-0 bottom-0 h-1/2" />
      <div className="absolute inset-x-18 bottom-14">
        {isDone && title && (
          <h3
            className={cn(
              'm-0 text-title font-semibold tracking-ask wrap-anywhere',
              isNews && 'motion-safe:animate-team-sharp',
            )}
          >
            {title}
          </h3>
        )}
        <PartLine part={part} around={around} />
      </div>
    </div>
  );
}
