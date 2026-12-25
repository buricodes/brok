import type { FreshStep } from '@shared/botComputer.ts';
import { cn } from '@/lib/cn.ts';
import { Actions, Note, PressButton, Title } from './parts.tsx';

const STEPS: [step: FreshStep, words: string][] = [
  ['close', 'Closing everything'],
  ['clear', 'Clearing the disk'],
  ['new', 'Setting up a clean one'],
];

interface ProgressProps {
  name: string;
  step: FreshStep;
  onDone: () => void;
}

export function Progress({ name, step, onDone }: ProgressProps) {
  const isDone = step === 'done';
  const now = isDone ? STEPS.length : STEPS.findIndex(([each]) => each === step);
  return (
    <div>
      <Title role="status">{isDone ? `${name} has a clean computer` : 'Starting fresh'}</Title>
      <div className="mt-12">
        {STEPS.map(([each, words], place) => (
          <div
            key={each}
            className={cn(
              'flex min-h-34 items-center gap-12 transition-colors duration-200',
              place > now ? 'text-close' : 'text-text',
              place === now && 'animate-fresh-pulse',
            )}
          >
            <svg
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              className="size-16 flex-none text-stays"
            >
              <path
                d="m3.5 8.5 3 3 6-6.5"
                pathLength="1"
                strokeDasharray="1"
                strokeDashoffset={place < now ? 0 : 1}
                className="transition-[stroke-dashoffset] duration-360 ease-glide"
              />
            </svg>
            {words}
          </div>
        ))}
      </div>
      <Note>{isDone ? 'It can carry on with its work now.' : 'This usually takes a few seconds.'}</Note>
      {isDone && (
        <Actions>
          <PressButton look="primary" onClick={onDone}>
            Done
          </PressButton>
        </Actions>
      )}
    </div>
  );
}
