import type { PlanItem } from '@shared/handyCards.ts';
import { callBrok } from '@/lib/api.ts';
import { openDirections } from '@/lib/directions.ts';
import { openOutside } from '@/lib/openOutside.ts';
import { doneSchema } from '@/lib/saving.ts';
import type { ChatAround } from '../../chat.ts';
import { CardButton } from '../shared/CardButton.tsx';
import { CardLink } from '../shared/CardLink.tsx';
import { ReminderButton } from '../shared/ReminderButton.tsx';
import { useCall } from '../shared/useCall.ts';
import { useCopy } from '../shared/useCopy.ts';
import { usePresses } from '../shared/usePresses.ts';

interface PlanActionsProps {
  item: PlanItem;
  place: number;
  rowId: string;
  around: ChatAround;
}

interface Move {
  label: string;
  act: () => void;
  isOver?: boolean;
}

export function PlanActions({ item, place, rowId, around: { bot, tools } }: PlanActionsProps) {
  const { press, isBusy } = usePresses(tools.note);
  const { call, write } = useCall(tools);
  const copy = useCopy(tools);
  const { address, phone, link, start, follow, isInCalendar, reminder } = item;
  const input = { agentId: bot.id, id: rowId, place };
  const addToCalendar = () => void press('add', () => callBrok('plan-calendar', input, doneSchema));

  const moves: Move[] = [
    follow && { label: 'Tell me if it changes', act: () => tools.ask(`Tell me if this changes: ${follow}`) },
    address && { label: 'Directions', act: () => openDirections(address) },
    phone && { label: `Call ${phone}`, act: () => call(phone) },
    phone && { label: 'Send a message', act: () => write(phone) },
    start && {
      label: isInCalendar ? 'In your calendar' : 'Add to calendar',
      act: addToCalendar,
      isOver: isInCalendar || isBusy('add'),
    },
    link && { label: 'Open the page', act: () => openOutside(link) },
    phone && { label: 'Copy', act: () => copy(phone) },
    address && { label: 'Copy address', act: () => copy(address) },
  ].filter(move => !!move);
  if (!moves.length && !reminder) return null;

  return (
    <div className="mt-8 flex min-h-32 flex-wrap items-center gap-x-4 gap-y-6">
      {moves.map(({ label, act, isOver = false }, order) => {
        const Look = order ? CardLink : CardButton;
        return (
          <Look key={label} disabled={isOver} onClick={act}>
            {label}
          </Look>
        );
      })}
      {reminder && (
        <ReminderButton
          {...{ reminder, input, tools }}
          action="plan-remind"
          label="Remind me before"
          isQuiet={moves.length > 0}
        />
      )}
    </div>
  );
}
