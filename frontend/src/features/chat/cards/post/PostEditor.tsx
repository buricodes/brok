import { useId } from 'react';
import type { PostPart } from '@shared/postCard.ts';
import { cn } from '@/lib/cn.ts';
import type { ChatAround } from '../../chat.ts';
import { CardLink } from '../shared/CardLink.tsx';
import { ClipChoices } from './ClipChoices.tsx';
import { ClipPicture } from './ClipPicture.tsx';
import { OwnPicture, PostRow } from './Person.tsx';
import { isTooLong, lengthNote } from './postLength.ts';
import { OwnLine } from './PostTexts.tsx';
import { kindOf } from './postWords.ts';
import type { PostTools } from './usePost.ts';

interface PostEditorProps {
  post: PostPart;
  place: number;
  around: ChatAround;
  tools: PostTools;
}

export function PostEditor({ post, place, around, tools }: PostEditorProps) {
  const { item, state } = tools;
  const isLast = place === item.posts.length - 1;
  const clip = item.clips.find(({ path }) => path === post.clip);
  return (
    <PostRow isConnected={!isLast} picture={<OwnPicture userName={around.userName} />}>
      {place === 0 && <OwnLine bot={around.bot} />}
      <PostBox key={item.rev ?? 0} post={post} place={place} tools={tools} />
      <ClipPicture
        clip={clip}
        isPlaying={!!clip && state.playing === clip.path}
        onPlay={() => tools.play(post.clip)}
        onRemove={() => tools.removeClip(post.id)}
      />
      {state.choosingFor === post.id && <ClipChoices item={item} post={post} tools={tools} />}
      <PostBar post={post} isLast={isLast} writesLong={around.bot.writesLong} tools={tools} />
    </PostRow>
  );
}

function PostBox({ post, place, tools }: Omit<PostEditorProps, 'around'>) {
  const id = useId();
  const { item, write } = tools;
  const count = item.posts.length;
  return (
    <div className="post-line-motion border-0 border-b border-solid border-connector focus-within:border-pink-soft">
      <label className="unseen" htmlFor={id}>
        {count > 1 ? `Post ${place + 1} of ${count}` : `Your ${kindOf(item)}`}
      </label>
      <textarea
        id={id}
        rows={1}
        placeholder="What do you want to say?"
        value={post.text}
        onChange={event => write(post.id, event.target.value)}
        className="block field-sizing-content max-h-post min-h-30 w-full min-w-0 resize-none overscroll-contain border-0 bg-transparent px-0 py-3 text-body wrap-anywhere text-text outline-none"
      />
    </div>
  );
}

interface PostBarProps {
  post: PostPart;
  isLast: boolean;
  writesLong?: boolean;
  tools: PostTools;
}

function PostBar({ post, isLast, writesLong, tools }: PostBarProps) {
  const { item, state, isBusy } = tools;
  const isChoosing = state.choosingFor === post.id;
  const clipWords = post.clip ? 'Try another clip' : 'Add a picture or clip';
  return (
    <div className="mt-4 -ml-8 flex min-h-36 flex-wrap items-center gap-x-4">
      <CardLink aria-expanded={isChoosing} onClick={() => tools.toggleClips(post.id)}>
        {isChoosing ? 'Hide clips' : clipWords}
      </CardLink>
      {item.posts.length > 1 && (
        <CardLink onClick={() => tools.removePost(post.id)} disabled={isBusy(`remove ${post.id}`)}>
          Remove this post
        </CardLink>
      )}
      {isLast && !item.to && (
        <CardLink onClick={() => tools.press('more')} disabled={isBusy('more')}>
          Add a post
        </CardLink>
      )}
      <span
        role="status"
        className={cn(
          'ms-auto text-note leading-22 tabular-nums',
          isTooLong(post.text, writesLong) ? 'text-card-fault' : 'text-axis',
        )}
      >
        {lengthNote(post.text, writesLong)}
      </span>
    </div>
  );
}
