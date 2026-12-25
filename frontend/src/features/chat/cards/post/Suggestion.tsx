import type { PostItem } from '@shared/postCard.ts';
import { cn } from '@/lib/cn.ts';
import { pictureOf } from './ClipPicture.tsx';
import { OnePost } from './OnePost.tsx';
import { OwnPicture, TheirPicture } from './Person.tsx';
import { PostDesk, type PostPlace } from './PostDesk.ts';
import { aboutSuggestion, statusLabel } from './postWords.ts';

interface SuggestionProps {
  item: PostItem;
  number: number;
  place: PostPlace;
  isOpen: boolean;
  isClosing: boolean;
  onToggle: () => void;
}

export const Suggestion = ({ isOpen, isClosing, onToggle, ...rest }: SuggestionProps) => (
  <div data-arrives="suggestion" className="border-0 border-b border-solid border-card-line">
    <SuggestionLine isOpen={isOpen} onToggle={onToggle} {...rest} />
    <div
      className={cn(
        'suggestion-fold-motion grid',
        isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0',
      )}
    >
      <div
        inert={!isOpen}
        className={cn('min-h-0', isOpen ? 'overflow-clip [overflow-clip-margin:4px]' : 'overflow-hidden')}
      >
        {(isOpen || isClosing) && (
          <div className="pt-6 pb-22">
            <OnePost item={rest.item} place={rest.place} isList />
          </div>
        )}
      </div>
    </div>
  </div>
);

type SuggestionLineProps = Omit<SuggestionProps, 'isClosing'>;

function SuggestionLine({ item: saved, number, place, isOpen, onToggle }: SuggestionLineProps) {
  const { item } = new PostDesk(saved, place);
  const [first] = item.posts;
  const clip = item.clips.find(({ path }) => path === first?.clip);
  const label = statusLabel(item) || (isOpen ? '' : 'Open');
  return (
    <button
      type="button"
      aria-expanded={isOpen}
      onClick={onToggle}
      className="group/suggestion grid min-h-72 w-full grid-cols-suggestion items-center gap-14 rounded-segment py-10 text-start text-option leading-19 max-card:grid-cols-suggestion-small"
    >
      {clip ? (
        <img
          src={pictureOf(clip)}
          alt=""
          className="h-46 w-72 rounded-segment object-cover max-card:h-38 max-card:w-56"
        />
      ) : (
        <span className="grid w-72 place-items-center max-card:w-56">
          {item.to ? (
            <TheirPicture to={item.to} place={number} />
          ) : (
            <OwnPicture userName={place.around.userName} />
          )}
        </span>
      )}
      <span className="min-w-0">
        <b className="suggestion-name-motion block truncate font-strong group-hover/suggestion:text-pink-soft">
          {first?.text || clip?.name}
        </b>
        <small className="block truncate text-note leading-19 text-dim">{aboutSuggestion(item)}</small>
      </span>
      <span className="text-note leading-19 whitespace-nowrap text-dim tabular-nums max-card:col-start-2 max-card:empty:hidden">
        {label}
      </span>
    </button>
  );
}
