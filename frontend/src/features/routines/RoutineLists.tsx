import { DayIdeas } from './ideas/DayIdeas.tsx';
import { ListTitle } from './ListTitle.tsx';
import { PageButton } from '@/components/PageButton.tsx';
import { RoutineRow } from './routine/RoutineRow.tsx';
import { summaryOf } from './routine/status.ts';
import { usePageTools } from './tools.ts';
import type { RoutinesPageState } from './useRoutinesPage.ts';
import { WaitingRoutines } from './WaitingRoutines.tsx';
import { NewWatch } from './watch/NewWatch.tsx';
import { WatchRow } from './watch/WatchRow.tsx';
import { todayInWords } from './watch/watchWords.ts';

export function RoutineLists({ page }: { page: RoutinesPageState }) {
  const { mainBot } = usePageTools();
  const { watches, routines, agentId, isShown } = page;
  return (
    <>
      <div className="mb-4 text-page-title font-semibold">Routines</div>
      <div role="status" className="mb-18 text-control text-text-quiet">
        {isShown ? summaryOf(routines) : 'Looking at your routines.'}
      </div>
      <NewWatch agentId={agentId} onReload={page.reload} />
      {watches.length > 0 && (
        <section>
          <ListTitle title="Watching">
            <span className="text-note leading-20 text-dim">{todayInWords(watches)}</span>
          </ListTitle>
          {watches.map(watch => (
            <WatchRow key={watch.id} watch={watch} actions={page.watchActions} />
          ))}
          <p className="m-0 mt-12 max-w-watch-note text-pretty text-note text-dim">
            Each mark is half an hour of looks, pink when something changed. Looking uses no AI. A Bot only
            starts when there is something new for it to do.
          </p>
        </section>
      )}
      <section>
        <ListTitle title="At set times">
          <PageButton look="link" onClick={() => page.edit(null)}>
            Start one when an email arrives
          </PageButton>
        </ListTitle>
        {!isShown && <WaitingRoutines />}
        {routines.map(routine => (
          <RoutineRow
            key={routine.automationId}
            routine={routine}
            actions={page.routineActions}
            onEdit={() => page.edit(routine)}
          />
        ))}
        {isShown && !routines.length && <DayIdeas agentId={agentId || mainBot} />}
      </section>
    </>
  );
}
