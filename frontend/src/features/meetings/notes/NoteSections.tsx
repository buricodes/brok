import type { Meeting, NoteRow } from '@shared/meetings.ts';
import { cn } from '@/lib/cn.ts';
import { GiveButton } from '../GiveButton.tsx';
import { readMeeting, useMeetingChanges } from '../meetingData.ts';
import { TimeOfRow } from './TimeOfRow.tsx';
import type { Stage } from './useReveal.ts';

const LONGEST_WAIT_MS = 520;
const EASE = 0.84;
const LINE = 'flex items-start gap-12 py-5 text-written';
const TEXT = 'min-w-0 flex-1 wrap-anywhere select-text';
const LATE = '[&_button]:animate-show-late';

export type Shown = 'full' | 'mine';

interface NoteSectionsProps {
  meeting: Meeting;
  shown: Shown;
  stage: Stage;
}

export function OwnLines({ lines }: { lines: string[] }) {
  return (
    <div className="mt-4">
      {lines.map((text, place) => (
        <div key={place} className={LINE}>
          <span data-me={place} className={cn(TEXT, 'font-own text-brightest')}>
            {text}
          </span>
        </div>
      ))}
    </div>
  );
}

export function NoteSections({ meeting, shown, stage }: NoteSectionsProps) {
  const sections = (meeting.notes?.sections ?? []).filter(
    ({ rows }) => shown === 'full' || rows.some(row => row.mine !== null),
  );
  const added = sections.flatMap(({ rows }) => rows.filter(row => row.mine === null));
  const waitOf = (row: NoteRow) =>
    row.mine === null && stage !== 'settled'
      ? Math.round(LONGEST_WAIT_MS * (1 - EASE ** added.indexOf(row)))
      : 0;
  return sections.map(({ key, title, rows }) => (
    <div key={key} className="mt-4">
      <h3
        className={cn(
          'm-0 mt-24 mb-4 text-detail font-semibold text-pink-soft',
          stage !== 'settled' && 'animate-show-late',
        )}
      >
        {title}
      </h3>
      {rows.map((row, place) => (
        <Note
          key={row.mine === null ? `added ${place}` : `mine ${row.mine}`}
          meeting={meeting}
          row={row}
          isOpen={row.mine !== null || (shown === 'full' && stage !== 'held')}
          isFresh={stage !== 'settled'}
          wait={waitOf(row)}
        />
      ))}
    </div>
  ));
}

interface NoteProps {
  meeting: Meeting;
  row: NoteRow;
  isOpen: boolean;
  isFresh: boolean;
  wait: number;
}

function Note({ meeting, row, isOpen, isFresh, wait }: NoteProps) {
  const { replace } = useMeetingChanges(meeting.id);
  const isMine = row.mine !== null;
  const promise = meeting.notes?.todo.find(({ id }) => id === row.todo);
  return (
    <div
      className={cn(
        'grid grid-cols-[minmax(0,1fr)]',
        isOpen ? 'added-open-motion grid-rows-[1fr] opacity-100' : 'added-motion grid-rows-[0fr] opacity-0',
      )}
      style={{ '--wait': `${wait}ms` }}
    >
      <div inert={!isOpen} className={cn('min-h-0', isMine ? 'overflow-visible' : 'overflow-hidden')}>
        <div className={cn(LINE, isFresh && LATE)}>
          <span
            data-me={row.mine ?? undefined}
            className={cn(TEXT, isMine ? 'font-own text-brightest' : 'text-added')}
          >
            {row.text}
          </span>
          {promise?.who === 'you' && (
            <GiveButton
              meetingId={meeting.id}
              promise={promise}
              size="line"
              onGiven={async () => replace(await readMeeting(meeting.id))}
            />
          )}
          {meeting.lines.length > 0 && <TimeOfRow meeting={meeting} at={row.at} />}
        </div>
      </div>
    </div>
  );
}
