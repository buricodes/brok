import type { Task } from '@shared/tasks.ts';
import { Button } from '@/components/Button.tsx';
import { botOf } from '../team.ts';
import { useTasks } from '../TasksContext.ts';
import { Rolling } from './Rolling.tsx';
import { TaskFace } from './TaskFace.tsx';
import { RowNote, TaskRow, TaskTitle, TILTS } from './TaskRow.tsx';

const ASLEEP = 0.14;
const SLEEPY = 0.45;

export const lidOf = ({ state }: Task) => (state === 'held' ? ASLEEP : undefined);

export function WaitingRow({ task }: { task: Task }) {
  const { team, actions } = useTasks();
  return (
    <TaskRow task={task}>
      {task.state === 'held' && <Snoring />}
      <TaskFace
        bot={botOf(team, task.agentId)}
        size={32}
        place={`next${task.id}`}
        lid={lidOf(task) ?? (task.picking ? undefined : SLEEPY)}
        isBusy={task.picking}
        className={`${TILTS} opacity-70`}
      />
      <div className="min-w-0 flex-1">
        <TaskTitle task={task} />
        <RowNote>
          <Rolling>{task.after}</Rolling>
        </RowNote>
      </div>
      {!task.picking && (
        <span className="relative z-1 flex flex-none">
          {task.state === 'next' ? (
            <Button onClick={() => actions.move('first', task.id)}>Do this first</Button>
          ) : (
            <Button onClick={() => actions.move('carry', task.id)}>
              {task.startedAt ? 'Carry on' : 'Start now'}
            </Button>
          )}
        </span>
      )}
    </TaskRow>
  );
}

function Snoring() {
  return (
    <span
      aria-hidden="true"
      className="absolute top-2 left-32 font-serif text-doze font-normal text-dim italic"
    >
      <i className="inline-block animate-doze opacity-0 motion-reduce:opacity-100">z</i>
      <i className="inline-block animate-doze-second opacity-0 motion-reduce:opacity-100">z</i>
    </span>
  );
}
