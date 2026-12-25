import { BotFace } from '@/components/BotFace.tsx';
import { cn } from '@/lib/cn.ts';
import { usePageTools } from '../tools.ts';
import { IDEAS, placeInDay } from './ideas.ts';

const MIDDAY = 12;

export function DayLine({ chosen }: { chosen: number }) {
  const { botOf, mainBot } = usePageTools();
  const idea = IDEAS[chosen];
  return (
    <div aria-hidden="true" className="mt-34 mb-30 overflow-x-clip px-18">
      <div className="relative h-44">
        <i className="absolute right-0 bottom-0 left-0 h-2 rounded-line bg-day-line" />
        {IDEAS.map(({ hour, title }, place) => (
          <b
            key={title}
            style={{ left: placeInDay(hour) }}
            className={cn(
              'hour-motion absolute -bottom-4 -ms-5 size-10 rounded-half bg-page',
              place === chosen ? 'scale-120 shadow-hour-chosen' : 'shadow-hour',
            )}
          />
        ))}
        <div
          style={{ transform: idea && `translateX(${placeInDay(idea.hour)})` }}
          className="pointer-events-none absolute inset-0 transition-transform duration-520 ease-travel motion-reduce:transition-none"
        >
          <div className="absolute bottom-8 -left-18 size-36">
            <BotFace bot={botOf(mainBot)} mainBot={mainBot} size={36} />
          </div>
        </div>
      </div>
      <div className="relative mt-14 flex justify-between text-label leading-20 text-text-quiet tabular-nums">
        <span>6:00</span>
        <span className="absolute -translate-x-1/2" style={{ left: placeInDay(MIDDAY) }}>
          Midday
        </span>
        <span>21:00</span>
      </div>
    </div>
  );
}
