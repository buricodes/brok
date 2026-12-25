import { cn } from '@/lib/cn.ts';
import type { Desk } from '../desk/Desk.ts';
import { doByHand } from './actions.ts';

const SIDE = 'relative h-38 px-18 text-center text-welcome-tip font-semibold';

export function WhoDoesIt({ desk, isAuto }: { desk: Desk; isAuto: boolean }) {
  return (
    <div
      role="group"
      aria-label="How to set this up"
      className="relative mt-18 inline-grid grid-cols-2 rounded-menu bg-either p-3"
    >
      <i
        className={cn(
          'absolute inset-y-3 left-3 w-[calc(50%-3px)] rounded-submit bg-either-chosen transition-transform duration-380 ease-out',
          !isAuto && 'translate-x-full',
        )}
      />
      <button
        type="button"
        aria-pressed={isAuto}
        onClick={() => desk.change({ isAuto: true, warning: '' })}
        className={cn(SIDE, isAuto ? 'text-text' : 'text-dim')}
      >
        Let Brok do it
      </button>
      <button
        type="button"
        aria-pressed={!isAuto}
        onClick={() => doByHand(desk)}
        className={cn(SIDE, isAuto ? 'text-dim' : 'text-text')}
      >
        I will do it
      </button>
    </div>
  );
}
