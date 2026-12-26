import { AppLogo } from '@/components/AppLogo.tsx';
import { BotFace } from '@/components/BotFace.tsx';
import { cn } from '@/lib/cn.ts';
import { useStore } from '@/lib/Store.ts';
import type { MentionSearch } from './MentionSearch.ts';
import { isMentioning, type Mention } from './mentions.ts';

export const MENTION_LIST = 'mention-list';
export const mentionId = (place: number) => `${MENTION_LIST}-${place}`;
const PANEL =
  'absolute start-0 bottom-full z-10 mb-8 w-mention-list max-w-full animate-up-in rounded-panel bg-tray shadow-tray';
const LOGO = 19;
const TITLES = { app: 'Apps', bot: 'Bots' };

const keepInView = (option: HTMLElement | null) => option?.scrollIntoView({ block: 'nearest' });

interface MentionListProps {
  mentions: MentionSearch;
  mainBot: string;
}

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
  if (!found.length)
    return (
      <p role="status" className={cn(PANEL, 'm-0 p-16 text-detail text-dim')}>
        No app or Bot with that name
      </p>
    );
  return (
    <div
      id={MENTION_LIST}
      role="listbox"
      aria-label="Apps and Bots"
      className={cn(PANEL, 'max-h-mention-height overflow-y-auto overscroll-contain p-6')}
    >
      {found.map((mention, place) => (
        <div key={`${mention.type} ${mention.id}`} role="presentation">
          {found[place - 1]?.type !== mention.type && (
            <p className="m-0 px-10 pt-8 pb-4 text-label text-dim">{TITLES[mention.type]}</p>
          )}
          <div
            id={mentionId(place)}
            role="option"
            aria-selected={place === at}
            ref={place === at ? keepInView : undefined}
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
