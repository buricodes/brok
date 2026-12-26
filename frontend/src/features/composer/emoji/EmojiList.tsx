import { cn } from '@/lib/cn.ts';
import type { FoundEmoji } from './emojis.ts';

export const EMOJI_LIST = 'emoji-list';
export const emojiId = (place: number) => `${EMOJI_LIST}-${place}`;

interface EmojiListProps {
  found: FoundEmoji[];
  at: number;
  onPick: (emoji: FoundEmoji) => void;
}

export const EmojiList = ({ found, at, onPick }: EmojiListProps) => (
  <div
    id={EMOJI_LIST}
    role="listbox"
    aria-label="Emoji"
    className="absolute start-0 bottom-full z-10 mb-16 w-emoji-list animate-up-in rounded-panel bg-tray p-6 shadow-tray"
  >
    {found.map((each, place) => (
      <div
        key={each.emoji}
        id={emojiId(place)}
        role="option"
        aria-selected={place === at}
        onPointerDown={event => {
          event.preventDefault();
          onPick(each);
        }}
        className={cn(
          'flex h-36 cursor-pointer items-center gap-12 rounded-field px-10 text-control hover:bg-fill',
          place === at && 'bg-fill',
        )}
      >
        <span aria-hidden="true" className="text-emoji">
          {each.emoji}
        </span>
        {each.name}
      </div>
    ))}
  </div>
);
