import type { Task } from '@shared/tasks.ts';
import { Button } from '@/components/Button.tsx';
import type { TaskActions } from '../useTaskActions.ts';
import { useTasks } from '../TasksContext.ts';

type TaskMove = [label: string, press: () => void];

export function TaskMoves({ task }: { task: Task }) {
  const { actions } = useTasks();
  return movesFor(task, actions).map(([label, press], place) => (
    <Button key={place} look="quiet" onClick={press}>
      {label}
    </Button>
  ));
}

function movesFor(task: Task, actions: TaskActions): TaskMove[] {
  const { id, agentId, state, live } = task;
  const chat: TaskMove = ['Open chat', () => actions.openChat(agentId)];
  const remove: TaskMove = ['Remove', () => actions.remove(task)];
  if (live) return state === 'work' ? [chat, ['Stop', () => actions.stopBot(agentId)]] : [chat];
  if (state === 'done') return [['Open again', () => actions.move('reopen', id)], chat, remove];

  const moves: TaskMove[] = [['Mark as done', () => actions.finish(id)], chat];
  if (state === 'work') moves.push(['Stop', () => actions.move('hold', id)]);
  if (state === 'next' && !task.picking)
    moves.push(['Do this first', () => actions.move('first', id)], remove);
  if (state === 'held' || state === 'open')
    moves.push([task.startedAt ? 'Carry on' : 'Start now', () => actions.move('carry', id)], remove);
  return moves;
}
