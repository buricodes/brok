import type { Task } from '@shared/tasks.ts';
import { cn } from '@/lib/cn.ts';
import { botOf } from '../team.ts';
import { useTasks } from '../TasksContext.ts';
import { Clock } from './Clock.tsx';
import { Rolling } from './Rolling.tsx';
import { StepDrawing } from './StepDrawing.tsx';
import { TaskFace } from './TaskFace.tsx';
import { RowNote, RowSide, TaskRow, TaskTitle, TILTS } from './TaskRow.tsx';

export function WorkingRow({ task }: { task: Task }) {
  const { team } = useTasks();
  const { verb, rest, kind } = task.step;
  return (
    <TaskRow task={task}>
      <TaskFace bot={botOf(team, task.agentId)} size={40} place={`work${task.id}`} isBusy className={TILTS} />
      <div className="min-w-0 flex-1">
        <TaskTitle task={task} />
        <RowNote>
          <Rolling>
            <span className="font-serif text-verb font-normal text-pink-soft italic">{verb}</span>
            {` ${rest}`}
          </Rolling>
        </RowNote>
        {task.plan.length > 1 && <StepBar plan={task.plan} />}
      </div>
      <StepDrawing kind={kind} />
      <RowSide>
        <Clock key={task.startedAt} since={task.startedAt ?? 0} />
      </RowSide>
    </TaskRow>
  );
}

const STEP_LOOKS = {
  done: 'bg-step-done',
  now: 'bg-underline-pink after:absolute after:inset-0 after:animate-step-run after:rounded-mark after:bg-pink-soft motion-reduce:bg-pink-soft',
  next: 'bg-segment',
};

function StepBar({ plan }: Pick<Task, 'plan'>) {
  const done = plan.filter(({ s }) => s === 'done').length;
  return (
    <div role="img" aria-label={`${done} of ${plan.length} steps done`} className="mt-7 flex w-steps gap-3">
      {plan.map(({ s }, place) => (
        <i
          key={place}
          className={cn(
            'relative h-3 flex-1 overflow-hidden rounded-mark transition-colors duration-300',
            STEP_LOOKS[s],
          )}
        />
      ))}
    </div>
  );
}
