import { Face } from '@/components/Face.tsx';
import { cn } from '@/lib/cn.ts';
import { colorOfBot } from '@/lib/faces/colors.ts';
import type { Worker } from './startWords.ts';

interface PhaseLooks {
  words?: string;
  lid?: number;
  face?: string;
  thread: string;
}

const SLEEPY = 0.24;
const EMPTY = '-translate-x-full';
const BREATHES = 'motion-safe:animate-welcome-breathe';
const HOPS = 'motion-safe:animate-welcome-hop';

const PHASES: Record<string, PhaseLooks> = {
  mail: { words: 'Waiting for your email', lid: SLEEPY, face: BREATHES, thread: EMPTY },
  waits: { words: 'Getting ready', lid: SLEEPY, thread: EMPTY },
  works: {
    face: 'motion-safe:animate-welcome-work',
    thread: 'transform-[translateX(-60%)] motion-safe:animate-welcome-run',
  },
  asks: { words: 'Has a question for you in the chat', face: HOPS, thread: '' },
  done: { words: 'Done, it is in the chat', face: HOPS, thread: '' },
  stopped: { words: 'Stopped before it was done', lid: SLEEPY, thread: EMPTY },
};

const looksOf = (phase: string): PhaseLooks =>
  (Object.hasOwn(PHASES, phase) && PHASES[phase]) || { thread: EMPTY };

const SECOND_DELAY = '140ms, 960ms';

export function BotAtWork({ worker, place }: { worker: Worker; place: number }) {
  const { bot, name, phase, step } = worker;
  const looks = looksOf(phase);
  return (
    <li
      data-phase={phase}
      className={cn(
        'relative wrap-anywhere max-roomy:grid max-roomy:grid-cols-[76px_minmax(0,1fr)] max-roomy:gap-x-16 max-roomy:border-b max-roomy:border-road max-roomy:py-18',
        place > 0 &&
          'before:absolute before:inset-y-0 before:-left-36 before:w-1 before:bg-road max-roomy:before:hidden',
      )}
    >
      <div className="flex h-196 items-end max-roomy:row-span-4 max-roomy:h-auto max-roomy:items-start">
        <span
          className={cn('-ms-24 block size-184 origin-bottom max-roomy:m-0 max-roomy:size-76', looks.face)}
          style={place === 1 ? { animationDelay: SECOND_DELAY } : undefined}
        >
          <Face bot={{ ...bot, name }} mainBot="" place="wk-" lid={looks.lid} />
        </span>
      </div>
      <h2 className="mt-18 text-welcome-at-work font-semibold max-roomy:m-0">{name}</h2>
      <p className="mt-3 min-h-46 text-pretty text-nav max-roomy:min-h-0">{bot.first}</p>
      <div aria-hidden="true" className="mt-16 h-3 overflow-hidden rounded-mark bg-pull">
        <i
          style={{ background: colorOfBot(bot.color) }}
          className={cn(
            'block size-full rounded-mark transition-transform duration-900 ease-out',
            looks.thread,
          )}
        />
      </div>
      <small role="status" className="mt-9 text-welcome-small welcome-lines-2 text-dim">
        {looks.words ?? (step || 'Getting started')}
      </small>
    </li>
  );
}
