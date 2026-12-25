import type { MeetingLine } from '@shared/meetings.ts';
import { cn } from '@/lib/cn.ts';
import { ROW, ROW_NOTE } from '../Row.tsx';
import { dayOf, lengthInWords } from '../words.ts';

interface EarlierMeetingsProps {
  meetings: MeetingLine[];
  onOpen: (id: string) => void;
}

export function EarlierMeetings({ meetings, onOpen }: EarlierMeetingsProps) {
  return meetings.map(({ id, title, state, line, at, secs }) => (
    <button
      key={id}
      type="button"
      data-meeting={id}
      onClick={() => onOpen(id)}
      className={cn(
        ROW,
        'relative w-full text-start before:pointer-events-none before:absolute before:-inset-x-10 before:inset-y-0 before:rounded-field before:transition-[background-color] before:duration-120 before:ease-[ease] hover:before:bg-chip-hover',
      )}
    >
      <span className="min-w-0 flex-1">
        <b className="font-strong wrap-anywhere">{title}</b>
        <small className={cn(ROW_NOTE, 'truncate [overflow-wrap:normal]')}>
          {state === 'writing' ? 'Brok is writing the notes…' : line}
        </small>
      </span>
      <span className="text-note leading-20 whitespace-nowrap text-dim tabular-nums">
        {`${dayOf(at)}, ${lengthInWords(secs)}`}
      </span>
    </button>
  ));
}
