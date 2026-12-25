import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { Meeting } from '@shared/meetings.ts';
import { Fold } from '@/components/Fold.tsx';
import { SegmentedControl } from '@/components/SegmentedControl.tsx';
import { cn } from '@/lib/cn.ts';
import { COLUMN, COLUMNS } from '../columns.tsx';
import { meetingKey, readMeeting } from '../meetingData.ts';
import type { NotesPlace } from '../useMeetingPlace.ts';
import { DeleteButtons } from './DeleteButtons.tsx';
import { FollowUpMail } from './FollowUpMail.tsx';
import { MeetingName } from './MeetingName.tsx';
import { NoteSections, OwnLines, type Shown } from './NoteSections.tsx';
import { NotesHeader } from './NotesHeader.tsx';
import { detailsInWords, legendFor } from './noteWords.ts';
import { Transcript } from './Transcript.tsx';
import { useFollowUp } from './useFollowUp.ts';
import { useReveal } from './useReveal.ts';

const SHOWN: { value: Shown; label: string }[] = [
  { value: 'full', label: 'Full notes' },
  { value: 'mine', label: 'Only mine' },
];

interface NotesPageProps {
  place: NotesPlace;
  onHome: () => void;
}

export function NotesPage({ place, onHome }: NotesPageProps) {
  const { data: meeting } = useQuery({
    queryKey: meetingKey(place.id),
    queryFn: () => readMeeting(place.id),
    staleTime: Infinity,
  });
  return meeting && <Notes meeting={meeting} place={place} onHome={onHome} />;
}

function Notes({ meeting, place, onHome }: NotesPageProps & { meeting: Meeting }) {
  const { page, stage, settle } = useReveal(meeting, place);
  const { draft, setDraft, press, keepAndClose } = useFollowUp(meeting);
  const [shown, setShown] = useState<Shown>('full');
  const isFresh = stage !== 'settled';
  const late = isFresh && 'animate-show-late';

  function choose(next: Shown) {
    setShown(next);
    settle();
  }
  return (
    <div ref={page} className="grid h-full grid-rows-[auto_minmax(0,1fr)]">
      <NotesHeader meeting={meeting} isMailOpen={!!draft} onHome={onHome} onMail={press} />
      <div className={cn(COLUMNS, 'paired:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]')}>
        <section aria-label="Notes" className={cn(COLUMN, 'px-36 pt-28 pb-48')}>
          <MeetingName meeting={meeting} />
          <p className={cn('m-0 mt-4 text-pretty text-dim tabular-nums', late)}>{detailsInWords(meeting)}</p>
          <Fold isOpen={!!draft}>
            {draft && (
              <FollowUpMail meetingId={meeting.id} draft={draft} onChange={setDraft} onClose={keepAndClose} />
            )}
          </Fold>
          <div
            className={cn(
              'mt-20 flex min-h-34 flex-wrap items-center justify-between gap-16 text-note leading-20',
              late,
            )}
          >
            <p className="m-0 text-pretty text-dim">{legendFor(meeting)}</p>
            {meeting.notes && meeting.mine.length > 0 && (
              <SegmentedControl label="Show" options={SHOWN} value={shown} onChange={choose} />
            )}
          </div>
          {meeting.notes ? (
            <NoteSections meeting={meeting} shown={shown} stage={stage} />
          ) : (
            <OwnLines lines={meeting.mine} />
          )}
          {meeting.state !== 'writing' && <DeleteButtons meeting={meeting} onDeleted={onHome} />}
        </section>
        <Transcript meeting={meeting} isFresh={isFresh} />
      </div>
    </div>
  );
}
