import type { Topic } from '@shared/helpers.ts';
import { Face } from '@/components/Face.tsx';
import { cn } from '@/lib/cn.ts';

export const BROK = { id: 'brok', name: 'Brok', shape: 'teardrop', color: 'magenta' };

const ROOMY = '[--lead:168px] [--size:112px] max-roomy:[--lead:104px] max-roomy:[--size:76px]';
const CROWDED = '[--lead:120px] [--size:80px] max-roomy:[--lead:64px] max-roomy:[--size:44px]';

interface StandingProps {
  bot: Pick<Topic, 'id' | 'name' | 'shape' | 'color'>;
  isLead?: boolean;
  isHere: boolean;
}

function Standing({ bot, isLead, isHere }: StandingProps) {
  return (
    <div
      className={cn(
        'flex-initial transition-[width] duration-420 ease-travel',
        isLead && '[--size:var(--lead)]',
        isHere ? 'w-[calc(var(--size)+6px)]' : 'w-0',
      )}
    >
      <span data-in={isLead ? 'hop' : undefined} className="block">
        <span
          className={cn(
            'mb-[calc(var(--size)*-0.095)] block size-(--size) origin-bottom',
            isLead && '-ms-18',
            isHere
              ? 'welcome-stand-arrives'
              : 'transform-[translateY(130%)_scale(0.8,1.15)] opacity-0 welcome-stand-leaves',
          )}
        >
          <Face bot={bot} mainBot="" place="wk-" />
        </span>
      </span>
    </div>
  );
}

interface FloorProps {
  topics: Topic[];
  isOn: (id: string) => boolean;
  isCrowded: boolean;
}

export function Floor({ topics, isOn, isCrowded }: FloorProps) {
  return (
    <div className="mt-auto border-b border-floor">
      <div
        className={cn(
          'flex min-h-200 items-end pt-40 welcome-overflow-floor max-roomy:min-h-120',
          isCrowded ? CROWDED : ROOMY,
        )}
      >
        <Standing bot={BROK} isLead isHere />
        {topics.map(topic => (
          <Standing key={topic.id} bot={topic} isHere={isOn(topic.id)} />
        ))}
      </div>
    </div>
  );
}
