import { useRef } from 'react';
import { cn } from '@/lib/cn.ts';
import type { CardProps } from '../Card.tsx';
import { CardFrame } from '../shared/CardFrame.tsx';
import { useIsNew } from '../shared/useIsNew.ts';
import { OnePost } from './OnePost.tsx';
import type { PostPlace } from './PostDesk.ts';
import { PostList } from './PostList.tsx';
import { titleOf } from './postWords.ts';

const SEEN_AFTER_MS = 1200;

export function PostCard({ row, around }: CardProps) {
  const frame = useRef<HTMLDivElement>(null);
  const isNew = useIsNew(row.id, row.b.timestampMs, SEEN_AFTER_MS);
  const card = row.b.message?.x;
  const [first] = card?.items ?? [];
  if (!card || !first) return null;
  const isList = card.items.length > 1;
  const place: PostPlace = { rowId: row.id, card, around, frame };
  return (
    <CardFrame
      around={around}
      ref={frame}
      data-post-card={row.id}
      look={cn('quick-card', isNew && 'post-arriving')}
      isFaceNew={isNew}
    >
      <p
        data-arrives="title"
        className={cn('m-0 text-body font-semibold text-balance wrap-anywhere', isList ? 'mb-2' : 'mb-14')}
      >
        {titleOf(card)}
      </p>
      {isList ? (
        <>
          <p className="m-0 mb-8 text-dim">Open one to read or change it.</p>
          <PostList place={place} />
        </>
      ) : (
        <div>
          <OnePost item={first} place={place} isList={false} />
        </div>
      )}
    </CardFrame>
  );
}
