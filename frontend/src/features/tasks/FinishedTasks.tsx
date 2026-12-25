import type { Board } from '@shared/tasks.ts';
import { FinishedRow } from './rows/FinishedRow.tsx';
import { Section } from './rows/Section.tsx';
import { finishedByDay } from './sorting.ts';

export function FinishedTasks({ board }: { board: Board }) {
  const days = finishedByDay(board);
  if (!days.length)
    return (
      <p className="m-0 mt-44 text-center text-pretty text-dim">
        Nothing finished yet. Results stay here for 30 days.
      </p>
    );
  return days.map(([day, tasks]) => (
    <Section key={day} name={day} isDay>
      {tasks.map(task => (
        <FinishedRow key={task.id} task={task} />
      ))}
    </Section>
  ));
}
