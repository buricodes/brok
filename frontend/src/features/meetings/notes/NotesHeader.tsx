import { meetingSchema, type Meeting } from '@shared/meetings.ts';
import { Button } from '@/components/Button.tsx';
import { TextButton } from '@/components/TextButton.tsx';
import { callBrok } from '@/lib/api.ts';
import { useMeetingChanges } from '../meetingData.ts';
import { useBriefly } from '../useBriefly.ts';
import { useJob } from '../useJob.ts';
import { nothingWasHeard, plainNotes } from './noteWords.ts';

interface NotesHeaderProps {
  meeting: Meeting;
  isMailOpen: boolean;
  onHome: () => void;
  onMail: () => void;
}

export function NotesHeader({ meeting, isMailOpen, onHome, onMail }: NotesHeaderProps) {
  const { replace } = useMeetingChanges(meeting.id);
  const { run } = useJob();
  const [isCopied, showCopied] = useBriefly();
  const { state, missing, notes } = meeting;

  const writeAgain = () =>
    run(async () => replace(await callBrok('meet-write', { id: meeting.id }, meetingSchema)));
  const copy = () =>
    run(async () => {
      await navigator.clipboard.writeText(plainNotes(meeting));
      showCopied();
    });
  return (
    <div className="flex min-h-68 flex-wrap items-center gap-12 border-b border-rule px-28 py-14">
      <TextButton onClick={onHome}>All meetings</TextButton>
      <span className="min-w-160 flex-1" />
      {state === 'writing' && (
        <span role="status" className="animate-said text-pink-soft">
          Brok is <span className="font-serif text-own-notes leading-20 font-normal italic">writing</span>{' '}
          your notes
        </span>
      )}
      {state === 'failed' && !nothingWasHeard(meeting) && <Button onClick={writeAgain}>Try again</Button>}
      {state === 'done' && missing && <Button onClick={writeAgain}>Write down the rest</Button>}
      {notes && (
        <>
          <Button onClick={copy}>{isCopied ? 'Copied' : 'Copy'}</Button>
          <Button look="primary" aria-expanded={isMailOpen} onClick={onMail}>
            Draft a follow up
          </Button>
        </>
      )}
    </div>
  );
}
