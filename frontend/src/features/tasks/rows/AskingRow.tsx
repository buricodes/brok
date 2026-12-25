import type { Task } from '@shared/tasks.ts';
import { Button } from '@/components/Button.tsx';
import { botOf } from '../team.ts';
import { useTasks } from '../TasksContext.ts';
import { Answers } from './Answers.tsx';
import { TaskFace } from './TaskFace.tsx';
import { TaskRow, TaskTitle, TILTS } from './TaskRow.tsx';

export function AskingRow({ task }: { task: Task }) {
  const { team } = useTasks();
  return (
    <TaskRow task={task} isAsking>
      <TaskFace bot={botOf(team, task.agentId)} size={40} place={`need${task.id}`} className={TILTS} />
      <div className="min-w-0 flex-1">
        <TaskTitle task={task} isLarge />
        <p className="m-0 mt-2 line-clamp-5 max-w-hint text-asking text-pretty wrap-anywhere text-bright">
          {task.ask}
        </p>
        <div data-answers className="relative z-1 mt-11 flex flex-wrap gap-8">
          <Answers task={task} />
          <OtherAnswer task={task} />
        </div>
      </div>
    </TaskRow>
  );
}

function OtherAnswer({ task }: { task: Task }) {
  const { openChat, replyTo } = useTasks().actions;
  const hasAnswers = task.opts.length > 0;
  if (task.live || task.askKind === 'approval') {
    const isOnlyWay = task.live && !hasAnswers;
    return (
      <Button size="answer" look={isOnlyWay ? 'plain' : 'quiet'} onClick={() => openChat(task.agentId)}>
        Open chat
      </Button>
    );
  }
  return (
    <Button size="answer" look={hasAnswers ? 'quiet' : 'primary'} onClick={() => replyTo(task.id)}>
      {hasAnswers ? 'Say something else' : 'Answer'}
    </Button>
  );
}
