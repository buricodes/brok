import type { PostItem, PostPart } from '@shared/postCard.ts';
import { cn } from '@/lib/cn.ts';
import { AddIcon } from '../shared/CardIcons.tsx';
import { pictureOf } from './ClipPicture.tsx';
import type { PostTools } from './usePost.ts';

const CHOICE =
  'clip-choice-motion h-44 w-68 animate-clip-pop overflow-hidden rounded-segment bg-cover-back active:scale-96';

interface ClipChoicesProps {
  item: PostItem;
  post: PostPart;
  tools: PostTools;
}

export const ClipChoices = ({ item, post, tools }: ClipChoicesProps) => (
  <div role="group" aria-label="Clips to choose from" className="mt-12 flex flex-wrap gap-8 p-2">
    {item.clips.map((clip, place) => {
      const isChosen = clip.path === post.clip;
      return (
        <button
          key={clip.path}
          type="button"
          aria-pressed={isChosen}
          aria-label={clip.name}
          title={clip.name}
          disabled={tools.isBusy(`clip ${post.id} ${clip.path}`)}
          onClick={() => tools.chooseClip(post.id, clip.path)}
          className={cn(
            CHOICE,
            isChosen ? 'opacity-100 shadow-chosen-slide' : 'opacity-60 hover:opacity-100',
          )}
          style={{ '--place': place }}
        >
          <img src={pictureOf(clip)} alt="" className="size-full object-cover" />
        </button>
      );
    })}
    <button
      type="button"
      aria-label="Choose a file from this computer"
      title="From this computer"
      onClick={() => tools.addFile(post.id)}
      className={cn(CHOICE, 'grid place-items-center text-file-text')}
      style={{ '--place': item.clips.length }}
    >
      <AddIcon />
    </button>
  </div>
);
