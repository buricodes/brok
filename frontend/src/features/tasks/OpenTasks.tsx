import type { Board, ComingUp } from '@shared/tasks.ts';
import { cn } from '@/lib/cn.ts';
import { EveryoneFree } from './free/EveryoneFree.tsx';
import { AskingRow } from './rows/AskingRow.tsx';
import { Section } from './rows/Section.tsx';
import { TaskFace } from './rows/TaskFace.tsx';
import { ROW, ROW_SLIM, RowSide, TILTS } from './rows/TaskRow.tsx';
import { WaitingRow } from './rows/WaitingRow.tsx';
import { WorkingRow } from './rows/WorkingRow.tsx';
import { groupsOf } from './sorting.ts';
import { botOf } from './team.ts';
import { useTasks } from './TasksContext.ts';
import { dayOf } from './words.ts';
import { clockOf } from '@/lib/times.ts';

export function OpenTasks({ board }: { board: Board }) {
  const { asking, working, waiting } = groupsOf(board);
  const isEveryoneFree = !asking.length && !working.length && !waiting.length;
  return (
    <>
      {asking.length > 0 && (
        <Section name="Needs you" glideName="h-need" count={asking.length}>
          {asking.map(task => (
            <AskingRow key={task.id} task={task} />
          ))}
        </Section>
      )}
      {working.length > 0 && (
        <Section name="Being worked on" glideName="h-work" count={working.length}>
          {working.map(task => (
            <WorkingRow key={task.id} task={task} />
          ))}
        </Section>
      )}
      {waiting.length > 0 && (
        <Section name="Waiting their turn" glideName="h-next" count={waiting.length}>
          {waiting.map(task => (
            <WaitingRow key={task.id} task={task} />
          ))}
        </Section>
      )}
      {isEveryoneFree && <EveryoneFree hasTasks={board.tasks.length > 0} />}
      {board.soon.length > 0 && (
        <Section name="Coming up by itself" glideName="h-soon">
          {board.soon.map(routine => (
            <ComingUpRow key={routine.id} routine={routine} />
          ))}
        </Section>
      )}
    </>
  );
}

function ComingUpRow({ routine }: { routine: ComingUp }) {
  const bot = botOf(useTasks().team, routine.agentId);
  const time = routine.at ? `${dayOf(routine.at)}, ${clockOf(routine.at)}` : 'Each morning';
  return (
    <div data-rises data-glide={`soon${routine.id}`} className={cn(ROW, ROW_SLIM)}>
      <span className="relative w-124 flex-none text-muted tabular-nums">{time}</span>
      <span className="min-w-0 flex-1 truncate">{routine.name}</span>
      <RowSide>{bot.name}</RowSide>
      <TaskFace bot={bot} size={24} place={`soon${routine.id}`} className={TILTS} />
    </div>
  );
}
