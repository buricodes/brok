import type { LiveMeeting } from '@shared/meetings.ts';
import { Button } from '@/components/Button.tsx';
import { callBrok } from '@/lib/api.ts';
import { doneSchema } from '@/lib/saving.ts';
import { secondsAt } from '../liveKeeper.ts';
import { useTools } from '../tools.ts';
import { useBriefly } from '../useBriefly.ts';
import { useJob } from '../useJob.ts';

interface LiveButtonsProps {
  live: LiveMeeting;
  isReadingBack: boolean;
  isStopping: boolean;
  onCatchUp: () => void;
  onStop: () => void;
}

export function LiveButtons({ live, isReadingBack, isStopping, onCatchUp, onStop }: LiveButtonsProps) {
  const { keeper } = useTools();
  const { run } = useJob();
  const [isMarked, showMarked] = useBriefly();

  const mark = () =>
    run(async () => {
      await callBrok('meet-mark', {}, doneSchema);
      showMarked();
    });
  function pause() {
    const paused = !live.paused;
    keeper.change({ secs: secondsAt(keeper.read(), Date.now()), paused });
    void run(() => callBrok('meet-set', { paused }, doneSchema));
  }
  return (
    <div className="flex flex-wrap items-center gap-8 border-t border-rule px-28 py-14">
      <Button size="steady" onClick={mark}>
        {isMarked ? 'Marked' : 'Mark this moment'}
      </Button>
      <Button disabled={isReadingBack} onClick={onCatchUp}>
        Catch me up
      </Button>
      <Button onClick={pause}>{live.paused ? 'Carry on' : 'Pause'}</Button>
      <span className="min-w-0 flex-1" />
      <Button look="primary" disabled={isStopping} onClick={onStop}>
        {isStopping ? 'Stopping…' : 'Stop and write notes'}
      </Button>
    </div>
  );
}
