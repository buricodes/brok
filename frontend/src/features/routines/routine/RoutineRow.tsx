import type { Routine } from '@shared/routines.ts';
import { Face } from '@/components/Face.tsx';
import { cn } from '@/lib/cn.ts';
import { useStore } from '@/lib/Store.ts';
import { desk } from '../Desk.ts';
import { Drawer } from '../Drawer.tsx';
import { usePageTools } from '../tools.ts';
import { RoutineDetails } from './RoutineDetails.tsx';
import { RunMarks } from './RunMarks.tsx';
import { isRunning, statusOf } from './status.ts';
import type { RoutineActions } from './useRoutineActions.ts';

interface RoutineRowProps {
  routine: Routine;
  actions: RoutineActions;
  onEdit: () => void;
}

export function RoutineRow({ routine, actions, onEdit }: RoutineRowProps) {
  const { botOf, mainBot } = usePageTools();
  const { openRoutine, closingRoutine } = useStore(desk);
  const { automationId: id, look } = routine;
  const isOpen = openRoutine === id;
  const { text, isWarning } = statusOf(routine);
  const startsWhen =
    look.on === 'email' && look.only
      ? `When an email arrives, ${look.only}`
      : (routine.triggerDescription ?? '');
  return (
    <div data-routine-row={id} className="border-b border-rule">
      <button
        type="button"
        data-row-line
        aria-expanded={isOpen}
        onClick={() => desk.toggleRoutine(id)}
        className={cn(
          'group/line grid min-h-72 w-full grid-cols-[38px_minmax(0,1fr)_128px] items-center gap-14 rounded-segment py-10 roomy:grid-cols-[38px_minmax(0,1fr)_104px_176px]',
          !routine.enabled && 'opacity-60',
        )}
      >
        <Face
          bot={botOf(routine.agentId)}
          mainBot={mainBot}
          size={38}
          className={cn(
            'transition-[scale] duration-260 ease-out group-hover/line:scale-107',
            isRunning(routine) && 'animate-bob',
          )}
        />
        <span className="min-w-0">
          <b className="flex items-center gap-8 font-strong">
            <span className="truncate">{routine.name}</span>
          </b>
          <small className="block truncate text-note text-dim">{startsWhen}</small>
        </span>
        <RunMarks runs={look.runs} />
        <span
          className={cn(
            'text-end text-note tabular-nums transition-[color] duration-200 ease-[ease]',
            isWarning ? 'text-amber' : 'text-dim',
          )}
        >
          {text}
        </span>
      </button>
      <Drawer isOpen={isOpen}>
        <div className="pb-24 roomy:ps-52">
          {(isOpen || closingRoutine === id) && (
            <RoutineDetails routine={routine} actions={actions} onEdit={onEdit} />
          )}
        </div>
      </Drawer>
    </div>
  );
}
