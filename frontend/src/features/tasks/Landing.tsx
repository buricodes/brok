import { useEffectEvent, useLayoutEffect, useRef } from 'react';
import type { Task } from '@shared/tasks.ts';
import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';
import { boxIn, faceIn, rowOf, type Box } from './motion/find.ts';
import { bounce, OUT, play } from './motion/play.ts';
import { TaskFace } from './rows/TaskFace.tsx';
import { botOf } from './team.ts';
import { useTasks } from './TasksContext.ts';

const FLIGHT_MS = 760;
const FACE = 40;

interface LandingProps {
  task: Task;
  from: Box;
  onLanded: () => void;
}

export function Landing({ task, from, onLanded }: LandingProps) {
  const { team } = useTasks();
  const flyer = useRef<HTMLDivElement>(null);
  const landed = useEffectEvent(onLanded);
  useLayoutEffect(() => {
    const page = flyer.current?.parentElement;
    if (page && flyer.current) void land(page, flyer.current, task.id, from).then(landed);
  }, [task.id, from]);
  return (
    <div
      ref={flyer}
      aria-hidden="true"
      className="flyer-origin pointer-events-none absolute top-0 left-0 z-6 flex items-center gap-14 font-strong whitespace-nowrap opacity-0"
    >
      <TaskFace bot={botOf(team, task.agentId)} size={FACE} place="fly" />
      <span>{task.name}</span>
    </div>
  );
}

async function land(page: Element, flyer: Element, id: string, from: Box) {
  const row = rowOf(page, id);
  const face = faceIn(row);
  if (!row || !face || prefersLessMotion()) return;
  row.scrollIntoView({ block: 'nearest' });
  const to = boxIn(page, face);
  const timing = { duration: FLIGHT_MS, easing: 'linear' };
  play(row, [{ opacity: 0 }, { opacity: 0, offset: 0.92 }, { opacity: 1 }], timing);
  await play(
    flyer,
    [
      { opacity: 0, transform: `translate(${from.x}px,${from.y}px) scale(.5)`, easing: OUT },
      {
        opacity: 1,
        transform: `translate(${from.x + 34}px,${from.y - 30}px) scale(1.12) rotate(-4deg)`,
        offset: 0.36,
        easing: 'cubic-bezier(.6,0,.3,1)',
      },
      { opacity: 1, transform: `translate(${to.x}px,${to.y}px) scale(${to.width / FACE})` },
    ],
    { ...timing, fill: 'none' },
  );
  bounce(face, 10);
}
