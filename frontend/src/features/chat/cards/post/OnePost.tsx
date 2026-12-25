import type { PostItem } from '@shared/postCard.ts';
import type { PostPlace } from './PostDesk.ts';
import { PostEditor } from './PostEditor.tsx';
import { PostFooter } from './PostFooter.tsx';
import { Answered, Posted } from './PostTexts.tsx';
import { usePost } from './usePost.ts';

interface OnePostProps {
  item: PostItem;
  place: PostPlace;
  isList: boolean;
}

export function OnePost({ item: saved, place, isList }: OnePostProps) {
  const tools = usePost(saved, place);
  const { item } = tools;
  const { card, around } = place;
  return (
    <>
      {item.to && !isList && <Answered to={item.to} />}
      {item.status === 'edit' ? (
        item.posts.map((post, number) => (
          <PostEditor key={post.id} post={post} place={number} around={around} tools={tools} />
        ))
      ) : (
        <Posted item={item} around={around} />
      )}
      <div data-arrives="end" className="mt-6 ps-48 max-card:ps-0">
        <PostFooter tools={tools} card={card} bot={around.bot} isList={isList} />
      </div>
    </>
  );
}
