import { useState } from 'react';
import type { WorkCard as Work } from '@shared/folders.ts';
import { TextButton } from '@/components/TextButton.tsx';
import { counted } from '@/lib/counted.ts';
import { fileAddress } from '@/lib/fileAddress.ts';
import { lengthInWords } from '@/lib/times.ts';
import type { ChatAround } from '../../chat.ts';
import type { CardProps } from '../Card.tsx';
import { CardButton } from '../shared/CardButton.tsx';
import { FoundFrame } from '../shared/FoundFrame.tsx';
import { AreYouSure } from './AreYouSure.tsx';
import { Compare, FRAME } from './Compare.tsx';
import { EarlierLooks } from './EarlierLooks.tsx';
import { useGoTo } from './useGoTo.ts';

export function WorkCard({ row, around }: CardProps) {
  const work = row.b.message?.work;
  if (!work) return null;
  return (
    <FoundFrame>
      <ShownWork work={work} around={around} />
    </FoundFrame>
  );
}

function noteOf({ files, tookMs, isUndone, pictureBefore, pictureAfter, isOld }: Work, canSlide: boolean) {
  if (isUndone) return 'The new version is kept for 30 days';
  const facts = `${lengthInWords(0, tookMs)}, ${counted(files, 'file')}`;
  return canSlide && pictureBefore && pictureAfter && !isOld
    ? `${facts}. Slide across to see what changed`
    : facts;
}

function ShownWork({ work, around }: { work: Work; around: ChatAround }) {
  const { folderId, folder, before, after, title, isUndone, isOld } = work;
  const [isLookingBack, setIsLookingBack] = useState(false);
  const going = useGoTo(folderId, around);
  return (
    <div className="max-w-job">
      <p role="status" className="m-0 text-lead font-medium tracking-lead text-balance wrap-anywhere">
        {isUndone ? `Undone. ${folder} is as it was before` : title}
      </p>
      <p className="m-0 mt-3 text-detail text-dim">{noteOf(work, !isLookingBack)}</p>
      {isLookingBack ? (
        <div className="mt-14">
          <EarlierLooks {...{ folderId, folder, around }} />
        </div>
      ) : (
        !isOld && <Pictures work={work} />
      )}
      <div className="mt-14 flex min-h-32 flex-wrap items-center gap-x-14 gap-y-6">
        {!isOld && !isLookingBack && (
          <CardButton disabled={going.isGoing} onClick={() => going.go(isUndone ? after : before)}>
            {isUndone ? 'Bring it back' : 'Undo this job'}
          </CardButton>
        )}
        <TextButton aria-expanded={isLookingBack} onClick={() => setIsLookingBack(!isLookingBack)}>
          {isLookingBack ? 'Close' : 'All earlier looks'}
        </TextButton>
      </div>
      <AreYouSure going={going} />
    </div>
  );
}

function Pictures({ work }: { work: Work }) {
  const { pictureBefore, pictureAfter, isPicturing, isUndone, title } = work;
  const only = isUndone ? pictureBefore : pictureAfter;
  if (isPicturing) return <p className="m-0 mt-14 text-detail text-text-quiet">Taking a picture of it</p>;
  if (!isUndone && pictureBefore && pictureAfter)
    return (
      <div className="mt-14">
        <Compare before={pictureBefore} now={pictureAfter} />
      </div>
    );
  if (!only) return null;
  return (
    <div className={`${FRAME} mt-14`}>
      <img
        src={fileAddress(only)}
        alt={isUndone ? 'As it was before' : title}
        className="size-full object-cover"
      />
    </div>
  );
}
