import { AppLogo } from '@/components/AppLogo.tsx';
import { BotFace } from '@/components/BotFace.tsx';
import { cn } from '@/lib/cn.ts';
import { useStore } from '@/lib/Store.ts';
import type { MentionSearch } from './MentionSearch.ts';
import type { Mention } from './mentions.ts';

export const MENTION_LIST = 'mention-list';
export const mentionId = (place: number) => `${MENTION_LIST}-${place}`;
const LOGO = 19;
const TITLES = { app: 'Apps', bot: 'Bots' };

interface MentionListProps {
  mentions: MentionSearch;
  mainBot: string;
}

export const isMentioning = ({ found, asked }: { found: Mention[]; asked: string | null }) =>
  found.length > 0 || (!!asked && !asked.includes(' '));

export const MentionPicture = ({ mention, mainBot }: { mention: Mention; mainBot: string }) => (
  <span aria-hidden="true" className="grid size-20 flex-none place-items-center">
    {mention.type === 'bot' ? (
      <BotFace bot={mention.bot} mainBot={mainBot} size={20} />
    ) : (
      <AppLogo kind={mention.kind} name={mention.name} size={LOGO} />
    )}
  </span>
);

export function MentionList({ mentions, mainBot }: MentionListProps) {
  const { found, at, asked } = useStore(mentions);
  if (!isMentioning({ found, asked })) return null;
  return (
    <div
      id={MENTION_LIST}
      role="listbox"
      aria-label="Apps and Bots"
      className="absolute start-0 bottom-full z-10 mb-8 max-h-mention-height w-mention-list max-w-full animate-up-in overflow-y-auto overscroll-contain rounded-panel bg-tray p-6 shadow-tray"
    >
      {!found.length && <p className="m-0 p-10 text-detail text-dim">No app or Bot with that name</p>}
      {found.map((mention, place) => (
        <div key={`${mention.type} ${mention.id}`} role="presentation">
          {found[place - 1]?.type !== mention.type && (
            <p className="m-0 px-10 pt-8 pb-4 text-label text-dim">{TITLES[mention.type]}</p>
          )}
          <div
            id={mentionId(place)}
            role="option"
            aria-selected={place === at}
            onPointerDown={event => {
              event.preventDefault();
              mentions.pick(mention);
            }}
            className={cn(
              'flex h-40 cursor-pointer items-center gap-12 rounded-field px-10 text-control hover:bg-fill',
              place === at && 'bg-fill',
            )}
          >
            <MentionPicture mention={mention} mainBot={mainBot} />
            <span className="max-w-3/5 flex-none truncate">{mention.name}</span>
            <span
              key={mention.hint}
              className="ms-auto min-w-0 animate-lift-quick truncate text-detail text-dim"
            >
              {mention.hint}
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}
