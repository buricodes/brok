import { cn } from '@/lib/cn.ts';
import { Section } from '../rows/Section.tsx';
import { TaskFace } from '../rows/TaskFace.tsx';
import { ROW, ROW_HOVER, ROW_MIDDLE, RowNote, RowTitle, TILTS } from '../rows/TaskRow.tsx';
import { botOf } from '../team.ts';
import { useTasks } from '../TasksContext.ts';
import { newTask } from '../view.ts';
import { Crew } from './Crew.tsx';

export function EveryoneFree({ hasTasks }: { hasTasks: boolean }) {
  const { team, actions } = useTasks();
  const title = hasTasks || !team.working.length ? 'Everyone is free' : 'Nothing on your list';
  return (
    <>
      <section className="mt-28 text-center">
        <Crew />
        <h2 className="m-0 mt-16 text-free font-semibold tracking-free">{title}</h2>
        <p className="mx-auto mt-6 mb-0 max-w-free text-asking text-balance text-dim">
          Hand something over above, or just ask in a chat. Any job that takes more than a minute shows up
          here by itself.
        </p>
      </section>
      <Section name="Try one of these">
        {team.ideas.map(({ text, botId, note }, place) => (
          <div
            key={text}
            data-rises
            onMouseEnter={() => !newTask.state.text && actions.hopInCrew(botId, 20)}
            className={cn(ROW, ROW_HOVER, ROW_MIDDLE)}
          >
            <TaskFace bot={botOf(team, botId)} size={32} place={`idea${place}`} className={TILTS} />
            <div className="min-w-0 flex-1">
              <RowTitle onPress={() => actions.giveJob(text, botId)}>{text}</RowTitle>
              <RowNote>{note}</RowNote>
            </div>
          </div>
        ))}
      </Section>
    </>
  );
}
