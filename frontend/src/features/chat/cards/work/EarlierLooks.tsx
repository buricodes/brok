import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { looksSchema, type FolderLook } from '@shared/folders.ts';
import { ProblemNote } from '@/components/ProblemNote.tsx';
import { callBrok } from '@/lib/api.ts';
import { cn } from '@/lib/cn.ts';
import { fileAddress } from '@/lib/fileAddress.ts';
import { momentInWords } from '@/lib/times.ts';
import type { ChatAround } from '../../chat.ts';
import { CardButton } from '../shared/CardButton.tsx';
import { AreYouSure } from './AreYouSure.tsx';
import { FRAME } from './Compare.tsx';
import { looksKey, useGoTo } from './useGoTo.ts';

interface EarlierLooksProps {
  folderId: string;
  folder: string;
  around: ChatAround;
}

export function EarlierLooks({ folderId, folder, around }: EarlierLooksProps) {
  const { data, error } = useQuery({
    queryKey: looksKey(folderId),
    queryFn: () => callBrok('folder-looks', { agentId: around.bot.id, folderId }, looksSchema),
    staleTime: 0,
  });
  const going = useGoTo(folderId, around);
  const [picked, setPicked] = useState('');
  if (error) return <ProblemNote message={error.message} />;
  if (!data) return <p className="m-0 mt-14 text-detail text-dim">Looking for the earlier ones</p>;
  const chosen = data.looks.find(({ id }) => id === (picked || data.now));
  const newest = data.looks.at(-1);
  const isNow = chosen?.id === data.now;
  return (
    <div>
      <p role="status" className="m-0 text-control text-pretty wrap-anywhere text-dim">
        {chosen && saidOf(chosen, folder, isNow, chosen === newest)}
      </p>
      {chosen?.picture && (
        <div className={cn(FRAME, 'mt-14')}>
          <img src={fileAddress(chosen.picture)} alt={chosen.title} className="size-full object-cover" />
        </div>
      )}
      <Strip looks={data.looks} chosen={chosen?.id ?? ''} onPick={setPicked} />
      <div className="mt-12 flex flex-wrap empty:hidden items-center gap-14">
        {chosen && !isNow && (
          <CardButton look="primary" disabled={going.isGoing} onClick={() => going.go(chosen.id)}>
            Go back to this
          </CardButton>
        )}
        {newest && isNow && chosen !== newest && (
          <CardButton
            disabled={going.isGoing}
            onClick={() => {
              setPicked('');
              going.go(newest.id);
            }}
          >
            Bring the newest back
          </CardButton>
        )}
      </div>
      <AreYouSure going={going} />
    </div>
  );
}

function saidOf({ at, title }: FolderLook, folder: string, isNow: boolean, isNewest: boolean) {
  if (isNow && isNewest) return `This is how ${folder} is now.`;
  if (isNow)
    return `${folder} is back at ${momentInWords(at)}. Nothing is lost, the newer ones stay here for 30 days.`;
  return `${title}, ${momentInWords(at)}. What came after this would go, but it is kept for 30 days.`;
}

interface StripProps {
  looks: FolderLook[];
  chosen: string;
  onPick: (id: string) => void;
}

const Strip = ({ looks, chosen, onPick }: StripProps) => (
  <div
    role="group"
    aria-label="Earlier looks, the newest first"
    className="mt-14 flex gap-14 overflow-x-auto overscroll-x-contain pt-3 pb-8"
  >
    {looks.toReversed().map(({ id, at, title, picture }) => (
      <button
        key={id}
        type="button"
        aria-pressed={id === chosen}
        aria-label={`${title}, ${momentInWords(at)}`}
        onClick={() => onPick(id)}
        className={cn(
          'group/look w-96 flex-none border-b-2 pb-5 text-start text-label',
          id === chosen ? 'border-pink-mid text-brightest' : 'border-transparent text-text-quiet',
        )}
      >
        <span
          className={cn(
            'look-thumb block h-56 overflow-hidden rounded-button bg-raised group-hover/look:opacity-100',
            id === chosen ? '-translate-y-3' : 'opacity-60',
          )}
        >
          {picture ? (
            <img src={fileAddress(picture)} alt="" className="size-full object-cover" />
          ) : (
            <span className="line-clamp-3 p-7 text-label wrap-anywhere text-muted">{title}</span>
          )}
        </span>
        {momentInWords(at)}
      </button>
    ))}
  </div>
);
