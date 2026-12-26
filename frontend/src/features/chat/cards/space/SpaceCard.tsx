import { useState } from 'react';
import type { SpaceAsk, SpaceFile } from '@shared/postedCards.ts';
import { Slider } from '@/components/Slider.tsx';
import { callBrok } from '@/lib/api.ts';
import { cn } from '@/lib/cn.ts';
import { counted } from '@/lib/counted.ts';
import { lookAddress } from '@/lib/chatFiles.ts';
import { doneSchema } from '@/lib/saving.ts';
import { useNow } from '@/lib/useNow.ts';
import type { ChatAround } from '../../chat.ts';
import type { CardProps } from '../Card.tsx';
import { CardButton } from '../shared/CardButton.tsx';
import { FoundFrame } from '../shared/FoundFrame.tsx';
import { usePresses } from '../shared/usePresses.ts';
import { adviceFor, fromLongAgo, roomInWords, sizeOf, ageInWords } from './spaceWords.ts';

const HOUR_MS = 3_600_000;
const FREE_SHARE = 0.06;

export function SpaceCard({ row, around }: CardProps) {
  const space = row.b.message?.space;
  if (!space?.files.length) return null;
  return (
    <FoundFrame>
      <ShownSpace rowId={row.id} {...{ space, around }} />
    </FoundFrame>
  );
}

interface ShownSpaceProps {
  rowId: string;
  space: SpaceAsk;
  around: ChatAround;
}

function ShownSpace({ rowId, space: { free, files, moved }, around: { bot, tools } }: ShownSpaceProps) {
  const now = useNow(HOUR_MS);
  const [count, setCount] = useState(() => fromLongAgo(files, now));
  const { press, isBusy } = usePresses(tools.note);
  const chosen = files.slice(0, count);
  const going = moved?.files ?? chosen.map(({ file }) => file);
  const [first, last] = [files[0], files.at(-1)];
  const clear = () => callBrok('space-clear', { agentId: bot.id, id: rowId, count }, doneSchema);
  return (
    <div className="max-w-space">
      <p className="m-0 text-body">
        Your computer has {roomInWords(free)} left. These are my own films and photos, the oldest first.
        {!moved && ' Slide to say how many may go.'}
      </p>
      <Strip files={files} going={going} isGone={!!moved} />
      {!moved && (
        <>
          <Slider
            label="How many may go"
            aria-valuetext={count ? counted(count, 'file', 'files') : 'Nothing goes'}
            tone="pink"
            min={0}
            max={files.length}
            value={count}
            onSlide={setCount}
            onChange={setCount}
            className="mt-6 w-full"
          />
          <p className="m-0 flex justify-between gap-16 text-small text-dim">
            <span>{first && `From ${ageInWords(first.madeAt, now)}`}</span>
            <span className="text-end">{last && `From ${ageInWords(last.madeAt, now)}`}</span>
          </p>
        </>
      )}
      <div className="mt-12 flex min-h-32 flex-wrap items-center gap-x-14 gap-y-6">
        {moved ? (
          <span role="status" className="text-small text-dim">
            {counted(moved.files.length, 'file is', 'files are')} in the Trash. Empty it to free{' '}
            {roomInWords(moved.size)}.
          </span>
        ) : (
          <>
            <CardButton
              look="primary"
              disabled={!count || isBusy('clear')}
              onClick={() => void press('clear', clear)}
            >
              {count ? `Move ${count} to the Trash, ${roomInWords(sizeOf(chosen))}` : 'Nothing goes'}
            </CardButton>
            {count > 0 && <span className="text-small text-dim">{adviceFor(chosen, now)}</span>}
          </>
        )}
      </div>
    </div>
  );
}

interface StripProps {
  files: SpaceFile[];
  going: string[];
  isGone: boolean;
}

function Strip({ files, going, isGone }: StripProps) {
  const total = sizeOf(files);
  const share = (size: number) => Math.max(0.03, size / total);
  const freed = isGone ? sizeOf(files.filter(({ file }) => going.includes(file))) / total : 0;
  return (
    <div aria-hidden="true" className="mt-12 flex h-92 gap-4">
      {files.map(({ file, name, size }) => (
        <span
          key={file}
          title={`${name}, ${roomInWords(size)}`}
          style={{ flexGrow: share(size) }}
          className={cn(
            'space-file min-w-0 basis-0 overflow-hidden rounded-row bg-raised',
            going.includes(file) && (isGone ? 'space-gone' : 'space-going'),
          )}
        >
          <img src={lookAddress(file)} alt="" className="block size-full object-cover" />
        </span>
      ))}
      <span className="space-free basis-0 rounded-row" style={{ flexGrow: FREE_SHARE + freed }} />
    </div>
  );
}
