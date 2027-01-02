import type { Task } from '@shared/tasks.ts';
import { Button } from '@/components/Button.tsx';
import { Clock } from '../rows/Clock.tsx';
import { TaskFace } from '../rows/TaskFace.tsx';
import { lidOf } from '../rows/WaitingRow.tsx';
import { botOf } from '../team.ts';
import { useTasks } from '../TasksContext.ts';
import { dayOf } from '../words.ts';
import { TaskMoves } from './TaskMoves.tsx';
import { TaskStory } from './TaskStory.tsx';
import { TellBot } from './TellBot.tsx';
import { clockOf } from '@/lib/times.ts';

export function TaskPanel({ task }: { task: Task }) {
  const { team, actions } = useTasks();
  const bot = botOf(team, task.agentId);

  return (
    <section
      data-panel
      aria-label={task.name}
      className="grid min-h-0 min-w-0 grid-rows-panel border-s border-rule bg-page"
    >
      <div data-panel-top className="flex items-center gap-10 ps-26 pt-18 pe-18 pb-12">
        <TaskFace bot={bot} size={32} place="one" isBusy={task.state === 'work'} lid={lidOf(task)} />
        <div className="min-w-0 flex-1">
          <b className="font-semibold">{bot.name}</b>
          <small className="block text-panel-state text-dim">
            <TaskProgress task={task} />
          </small>
        </div>
        <Button look="quiet" onClick={() => void actions.closeTask()}>
          Close
        </Button>
      </div>
      <TaskStory key={task.id} task={task} botName={bot.name} />
      <div className="border-t border-rule px-18 pt-14 pb-18">
        {!task.live && <TellBot key={task.id} taskId={task.id} botName={bot.name} />}
        <div className="mt-8 flex flex-wrap gap-2">
          <TaskMoves task={task} />
        </div>
      </div>
    </section>
  );
}

function TaskProgress({ task }: { task: Task }) {
  if (task.state === 'work') {
    const step = task.plan.findIndex(({ s }) => s === 'now') + 1;
    return (
      <>
        {'Working for '}
        <Clock key={task.startedAt} since={task.startedAt ?? 0} />
        {step > 0 && `, step ${step} of ${task.plan.length}`}
      </>
    );
  }
  return progressInWords(task);
}

function progressInWords({ state, startedAt, doneAt }: Task) {
  if (state === 'need') return 'Waiting for you';
  if (state === 'next') return 'Waiting its turn';
  if (state === 'held') return 'Stopped';
  if (state === 'open') return startedAt ? 'Still open' : 'Not started';
  return doneAt ? `Finished ${dayOf(doneAt).toLowerCase()} at ${clockOf(doneAt)}` : 'Finished';
}
