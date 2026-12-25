import { Fold } from '@/components/Fold.tsx';
import { TextButton } from '@/components/TextButton.tsx';
import { SpokenWords } from '../SpokenWords.tsx';
import type { CatchUp } from './useCatchUp.ts';

export function LastFiveMinutes({ catchUp }: { catchUp: CatchUp }) {
  const { text, isReading, isOpen, close } = catchUp;
  return (
    <Fold isOpen={isOpen} isKept>
      <div className="mb-18 rounded-panel bg-popover px-18 py-16">
        <div className="flex items-center justify-between gap-16">
          <b className="font-semibold">The last five minutes</b>
          <TextButton onClick={close}>Close</TextButton>
        </div>
        <p aria-live="polite" className="m-0 mt-6 leading-22 text-pretty text-device-hover">
          {isReading ? 'Reading back…' : <SpokenWords text={text} />}
        </p>
      </div>
    </Fold>
  );
}
