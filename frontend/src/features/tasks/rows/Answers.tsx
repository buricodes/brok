import type { Task } from '@shared/tasks.ts';
import { Button } from '@/components/Button.tsx';
import { useTasks } from '../TasksContext.ts';

export function Answers({ task }: { task: Task }) {
  const { answer } = useTasks().actions;
  return task.opts.map((option, place) => (
    <Button
      key={`${place}${option.t}`}
      size="answer"
      look={option.main ? 'primary' : 'plain'}
      title={option.d || undefined}
      onClick={event => answer(task, option, event.currentTarget)}
    >
      {option.t}
    </Button>
  ));
}
