import type { MeetingsHome } from '@shared/meetings.ts';
import { startedMeetingSchema } from '@shared/meetings.ts';
import { Button } from '@/components/Button.tsx';
import { callBrok } from '@/lib/api.ts';
import { useTools } from '../tools.ts';
import { useJob } from '../useJob.ts';
import { HomeHeading } from './HomeHeading.tsx';
import { briefLines, detailsInWords, whenInWords } from './nextMeetingWords.ts';

interface NextUpProps {
  home: MeetingsHome;
  now: number;
  onStarted: () => void;
}

export function NextUp({ home, now, onStarted }: NextUpProps) {
  const { next, settings } = home;
  const button = settings.canHear ? <StartButton onStarted={onStarted} /> : <AddKeyButton />;
  if (!next)
    return (
      <HomeHeading
        title="Meeting notes"
        below={
          settings.canHear
            ? 'Write a few words while you talk. Brok listens, and fills in the rest.'
            : 'Brok listens with Deepgram. Add a key once and you are ready.'
        }
      >
        {button}
      </HomeHeading>
    );
  const brief = briefLines(next);
  return (
    <>
      <HomeHeading above={whenInWords(next.start, now)} title={next.title} below={detailsInWords(next)}>
        {button}
      </HomeHeading>
      {brief.length > 0 && (
        <ul aria-label="Before you go in" className="m-0 mt-16 grid gap-9 p-0">
          {brief.map(({ title, text }) => (
            <li key={title} className="grid list-none grid-cols-[104px_minmax(0,1fr)] gap-14">
              <span className="text-dim">{title}</span>
              <span>{text}</span>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function StartButton({ onStarted }: { onStarted: () => void }) {
  const { keeper } = useTools();
  const { isBusy, run } = useJob();
  const start = () =>
    run(async () => {
      const { live } = await callBrok('meet-start', {}, startedMeetingSchema);
      onStarted();
      keeper.begin(live);
    });
  return (
    <Button look="primary" size="tall" disabled={isBusy} onClick={start}>
      {isBusy ? 'Starting…' : 'Start notes'}
    </Button>
  );
}

function AddKeyButton() {
  const { onOpenSettings } = useTools();
  return (
    <Button look="primary" size="tall" onClick={() => onOpenSettings('keys')}>
      Add a Deepgram key
    </Button>
  );
}
