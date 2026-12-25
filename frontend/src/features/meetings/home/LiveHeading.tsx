import type { LiveMeeting } from '@shared/meetings.ts';
import { Button } from '@/components/Button.tsx';
import { clock } from '../words.ts';
import { HomeHeading } from './HomeHeading.tsx';

export function LiveHeading({ live, onBack }: { live: LiveMeeting; onBack: () => void }) {
  const time = (
    <>
      <i className="inline-block size-8 flex-none animate-recording rounded-half bg-red" />
      {` ${clock(live.secs)}`}
    </>
  );
  return (
    <HomeHeading above={time} title={live.title || 'Meeting in progress'}>
      <Button look="primary" size="tall" onClick={onBack}>
        Back to it
      </Button>
    </HomeHeading>
  );
}
