import type { NotchWrittenNotes } from '@shared/notch.ts';
import { Button, MainButton } from '../parts/Button.tsx';
import { useNotch } from '../state/useNotch.ts';
import { giveTask, openNotes } from './meetingActions.ts';
import { MeetingCard } from './MeetingCard.tsx';

const LONGEST_TASK = 34;

const count = (number: number, one: string, more: string) => `${number} ${number === 1 ? one : more}`;
const shorten = (task: string) =>
  task.length > LONGEST_TASK ? `${task.slice(0, LONGEST_TASK - 1).trimEnd()}…` : task;

function factsOf({ decisions, yours, theirs, title }: NotchWrittenNotes) {
  const facts = [
    decisions && count(decisions, 'decision', 'decisions'),
    yours && count(yours, 'thing for you', 'things for you'),
    theirs && `${theirs} for others`,
  ].filter(Boolean);
  return facts.join(', ') || title;
}

export function MeetingDone() {
  const { written, given } = useNotch().meeting;
  if (!written) return null;
  const { offer } = written;
  return (
    <MeetingCard title="Your notes are ready" about={factsOf(written)}>
      <MainButton onPress={() => openNotes(written)}>Open notes</MainButton>
      {offer && (
        <Button title={offer.task} disabled={!!given} onPress={() => giveTask(written)}>
          {given || `Give ${offer.bot} “${shorten(offer.task)}”`}
        </Button>
      )}
    </MeetingCard>
  );
}
