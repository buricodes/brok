import type { Task } from '@shared/tasks.ts';
import { Icon } from '@/components/Icon.tsx';
import { botOf } from '../team.ts';
import { useTasks } from '../TasksContext.ts';
import { firstLineOf } from '../words.ts';
import { TaskFace } from './TaskFace.tsx';
import { RowNote, RowSide, TaskRow, TaskTitle, TILTS } from './TaskRow.tsx';
import { clockOf } from '@/lib/times.ts';

const LONGEST_NOTE = 180;

export function FinishedRow({ task }: { task: Task }) {
  const { team, actions } = useTasks();
  const result = firstLineOf(task.result) || (task.ticked ? 'You ticked it off' : 'Finished');
  return (
    <TaskRow task={task}>
      <button
        type="button"
        aria-label={`Open “${task.name}” again`}
        title="Open again"
        onClick={() => actions.move('reopen', task.id)}
        className="relative z-1 grid size-24 flex-none place-items-center rounded-segment bg-ok text-page transition-[scale] duration-150 ease-out before:absolute before:-inset-8 active:scale-94"
      >
        <Icon name="tick" className="size-15" />
      </button>
      <div className="min-w-0 flex-1">
        <TaskTitle task={task} />
        <RowNote>{result.slice(0, LONGEST_NOTE)}</RowNote>
      </div>
      <RowSide>{clockOf(task.doneAt ?? 0)}</RowSide>
      <TaskFace bot={botOf(team, task.agentId)} size={28} place={`done${task.id}`} className={TILTS} />
    </TaskRow>
  );
}
