import type { Routine } from '@shared/routines.ts';
import { cn } from '@/lib/cn.ts';
import { useStore } from '@/lib/Store.ts';
import { Actions } from '../Actions.tsx';
import { desk } from '../Desk.ts';
import { PageButton } from '@/components/PageButton.tsx';
import { QuietNote } from '../QuietNote.tsx';
import { SmallTitle } from '../SmallTitle.tsx';
import { usePageTools } from '../tools.ts';
import { detailsOf } from './detailsOf.tsx';
import { startWords } from './detailWords.ts';
import { Road } from './Road.tsx';
import type { RoutineActions } from './useRoutineActions.ts';

interface RoutineDetailsProps {
  routine: Routine;
  actions: RoutineActions;
  onEdit: () => void;
}

export function RoutineDetails({ routine, actions, onEdit }: RoutineDetailsProps) {
  const tools = usePageTools();
  const { starting, signingIn } = useStore(desk);
  const details = detailsOf({
    routine,
    name: tools.botOf(routine.agentId).name,
    isStarting: starting === routine.automationId,
    isSigningIn: signingIn === routine.automationId,
    tools,
    actions,
  });
  return (
    <>
      {details.hasStart && (
        <p className="m-0 mb-16 max-w-section text-pretty wrap-anywhere">
          {startWords(routine)}
          <PageButton look="sentence" onClick={onEdit}>
            Change
          </PageButton>
        </p>
      )}
      <SmallTitle className={cn(details.isFresh && 'animate-lift-row')}>{details.title}</SmallTitle>
      <QuietNote>{details.note}</QuietNote>
      {details.hasRoad && <Road routine={routine} />}
      {details.secondNote && <QuietNote>{details.secondNote}</QuietNote>}
      {details.actions && <Actions actions={details.actions} />}
    </>
  );
}
