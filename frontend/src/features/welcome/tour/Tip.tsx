import { Face } from '@/components/Face.tsx';
import { skip } from '../desk/moves.ts';
import { Button } from '../parts/Button.tsx';
import type { ScreenProps } from '../screenProps.ts';
import { BROK } from '../week/Floor.tsx';
import { showStop } from './moves.ts';
import type { TourStop } from './stops.ts';

const SHORTCUTS = [
  { keys: 'hold ⌥', does: 'dictate into any app' },
  { keys: '⌃ Space', does: 'talk to Brok' },
  { keys: 'esc esc', does: 'stop Brok using your Mac' },
];

function Shortcuts() {
  return (
    <ul className="mt-10 grid gap-5 text-welcome-tab text-nav">
      {SHORTCUTS.map(({ keys, does }) => (
        <li key={keys} className="flex items-center gap-9">
          <kbd className="min-w-74 rounded-mem bg-shortcut text-center font-mono text-welcome-shortcut font-semibold text-text">
            {keys}
          </kbd>
          {does}
        </li>
      ))}
    </ul>
  );
}

interface TipProps extends ScreenProps {
  stop: TourStop;
  count: number;
  at: [x: number, y: number];
}

export function Tip({ desk, state, stop, count, at: [left, top] }: TipProps) {
  const place = state.stop;
  const isLive = stop.isNotch && state.notch;
  return (
    <section
      data-tip="box"
      aria-live="polite"
      style={{ left, top }}
      className="absolute w-316 rounded-tour bg-tour-tip px-18 pt-18 pb-14 shadow-tour welcome-tip-motion"
    >
      <div className="mb-9 flex items-center gap-9 text-welcome-state text-dim tabular-nums">
        <Face bot={BROK} mainBot="" place="ob-" size={28} />
        {`${place + 1} of ${count}`}
      </div>
      <button
        type="button"
        onClick={() => skip(desk)}
        className="absolute top-14 right-12 min-h-32 rounded-field px-10 text-welcome-tab text-dim"
      >
        Skip
      </button>
      <div data-tip="words">
        <h3 className="text-welcome-stop font-semibold">{stop.title}</h3>
        <p className="mt-5 text-welcome-know text-pretty text-nav">{isLive ? stop.liveText : stop.text}</p>
        {stop.isNotch && <Shortcuts />}
      </div>
      <div className="mt-14 flex justify-between gap-8">
        <Button look="words" size="tip" onClick={() => void showStop(desk, place - 1)}>
          Back
        </Button>
        <Button look="primary" size="tip" data-tip="next" onClick={() => void showStop(desk, place + 1)}>
          {place === count - 1 ? 'Done' : 'Next'}
        </Button>
      </div>
    </section>
  );
}
