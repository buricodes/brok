import { caughtUpSchema } from '@shared/meetings.ts';
import { callBrok } from '@/lib/api.ts';
import { useKeptState } from '@/lib/useKeptState.ts';
import { useJob } from '../useJob.ts';

const CLOSED = { text: '', isReading: false };

export function useCatchUp(meetingId: string) {
  const [kept, setKept] = useKeptState('meetings-catch-up', { meeting: '', ...CLOSED });
  const { run } = useJob();
  const { text, isReading } = kept.meeting === meetingId ? kept : CLOSED;
  const change = (part: Partial<typeof CLOSED>) => setKept({ meeting: meetingId, ...CLOSED, ...part });

  const read = () =>
    run(async () => {
      change({ isReading: true });
      try {
        change({ text: (await callBrok('meet-catch-up', {}, caughtUpSchema)).text });
      } catch (problem) {
        change(CLOSED);
        throw problem;
      }
    });
  return { text, isReading, isOpen: isReading || !!text, read, close: () => change(CLOSED) };
}

export type CatchUp = ReturnType<typeof useCatchUp>;
