import type { PostClip, PostItem, PostPart } from '@shared/postCard.ts';
import { cn } from '@/lib/cn.ts';
import { AddIcon, RemoveIcon } from '../shared/CardIcons.tsx';
import { pictureOf } from './ClipPicture.tsx';
import type { PostTools } from './usePost.ts';

const CHOICE = 'clip-choice-motion h-44 w-68 overflow-hidden rounded-segment bg-cover-back active:scale-96';
const REMOVE = cn(
  'clip-remove-motion absolute top-3 right-3 grid size-22 place-items-center rounded-half bg-clip-button text-white hover:bg-black active:scale-94',
  'opacity-0 group-focus-within/clip:opacity-100 group-hover/clip:opacity-100 pointer-coarse:opacity-100',
);

interface ClipChoicesProps {
  item: PostItem;
  post: PostPart;
  tools: PostTools;
}

export const ClipChoices = ({ item, post, tools }: ClipChoicesProps) => (
  <div role="group" aria-label="Clips to choose from" className="mt-12 flex flex-wrap gap-8 p-2">
    {item.clips.map((clip, place) => (
      <ClipChoice key={clip.path} clip={clip} place={place} post={post} tools={tools} />
    ))}
    <button
      type="button"
      aria-label="Choose a file from this computer"
      title="From this computer"
      onClick={() => tools.addFile(post.id)}
      className={cn(CHOICE, 'grid animate-clip-pop place-items-center text-file-text')}
      style={{ '--place': item.clips.length }}
    >
      <AddIcon />
    </button>
  </div>
);

interface ClipChoiceProps {
  clip: PostClip;
  place: number;
  post: PostPart;
  tools: PostTools;
}

function ClipChoice({ clip, place, post, tools }: ClipChoiceProps) {
  const isChosen = clip.path === post.clip;
  return (
    <div className="group/clip relative animate-clip-pop" style={{ '--place': place }}>
      <button
        type="button"
        aria-pressed={isChosen}
        aria-label={clip.name}
        title={clip.name}
        disabled={tools.isBusy(`clip ${post.id} ${clip.path}`)}
        onClick={() => tools.chooseClip(post.id, clip.path)}
        className={cn(
          CHOICE,
          'block',
          isChosen ? 'opacity-100 shadow-chosen-slide' : 'opacity-60 hover:opacity-100',
        )}
      >
        <img src={pictureOf(clip)} alt="" className="size-full object-cover" />
      </button>
      <button
        type="button"
        aria-label={`Remove ${clip.name}`}
        title="Remove"
        disabled={tools.isBusy(`drop clip ${clip.path}`)}
        onClick={() => tools.dropClip(clip.path)}
        className={REMOVE}
      >
        <RemoveIcon />
      </button>
    </div>
  );
}
