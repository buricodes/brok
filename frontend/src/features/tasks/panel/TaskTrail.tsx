import type { Task } from '@shared/tasks.ts';
import { cn } from '@/lib/cn.ts';
import { startsWithCapital } from '../words.ts';
import { clockOf } from '@/lib/times.ts';

interface Step {
  look: 'done' | 'now' | 'next';
  words: string;
  note?: string;
  at?: number;
}

const DOTS = {
  done: 'bg-muted',
  now: 'bg-pink-soft shadow-step-now',
  next: 'shadow-can',
};

export function TaskTrail({ task }: { task: Task }) {
  const steps = stepsOf(task);
  return (
    <div>
      {steps.length > 0 && (
        <>
          <h3 className="m-0 mt-26 mb-10 text-detail font-semibold">
            {task.state === 'done' ? 'What was done' : 'How it is going'}
          </h3>
          <ol data-trail className="m-0 list-none p-0">
            {steps.map((step, place) => (
              <TrailStep key={place} step={step} />
            ))}
          </ol>
        </>
      )}
    </div>
  );
}

function TrailStep({ step: { look, words, note, at } }: { step: Step }) {
  return (
    <li
      className={cn(
        'relative grid grid-cols-trail gap-12 pb-16',
        'not-last:before:absolute not-last:before:top-20 not-last:before:bottom-0 not-last:before:left-9.25',
        'not-last:before:w-1.5 not-last:before:bg-connector',
        look === 'next' && 'text-dim',
      )}
    >
      <i aria-hidden="true" className={cn('m-5 size-10 rounded-half', DOTS[look])} />
      <div>
        {words}
        {note && <p className="m-0 truncate text-detail text-dim">{note}</p>}
      </div>
      <small className="text-trail-time text-dim tabular-nums">{at ? clockOf(at) : ''}</small>
    </li>
  );
}

function stepsOf({ state, plan, trail }: Task): Step[] {
  const isGoing = state === 'work' || state === 'need';
  if (!plan.length)
    return trail.map(({ w, n, s, at }, place) => ({
      look: place === trail.length - 1 && isGoing ? 'now' : 'done',
      words: startsWithCapital(w),
      note: [n > 1 ? `${n} steps` : '', s].filter(Boolean).join(' · '),
      at,
    }));
  return plan.map(({ t, s, v, at }) => {
    const isPaused = s === 'now' && !isGoing;
    return {
      look: state === 'done' ? 'done' : isPaused ? 'next' : s,
      words: s === 'now' && isGoing && v ? v : t,
      at,
    };
  });
}
