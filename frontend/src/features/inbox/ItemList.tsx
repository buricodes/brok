import { Fragment, useEffect, useRef } from 'react';
import { cn } from '@/lib/cn.ts';
import { firstLine, type Entry } from './entries.ts';
import { StillFace } from './StillFace.tsx';
import { agoInWords, dayInWords } from './times.ts';
import type { InboxView } from './useInboxView.ts';
import { WaitingInbox } from './WaitingInbox.tsx';

const groupOf = ({ section, at }: Entry) => (section === 'needs' ? 'Needs you' : dayInWords(at));

export function ItemList({ view }: { view: InboxView }) {
  const { shown, isEmpty, chosen, team } = view;
  const list = useRef<HTMLDivElement>(null);
  const chosenId = chosen?.id;
  useEffect(() => {
    if (chosenId)
      list.current
        ?.querySelector(`[data-inbox="${CSS.escape(chosenId)}"]`)
        ?.scrollIntoView({ block: 'nearest' });
  }, [chosenId, team]);

  return (
    <div ref={list} className="flex-1 overflow-y-auto overscroll-contain px-8 pb-16">
      {isEmpty && <WaitingInbox />}
      {shown.map((entry, place) => {
        const group = groupOf(entry);
        const last = shown[place - 1];
        return (
          <Fragment key={entry.id}>
            {(!last || groupOf(last) !== group) && (
              <div className="px-10 pt-14 pb-6 text-tick font-medium tracking-day text-text-faint uppercase">
                {group}
              </div>
            )}
            <ItemRow entry={entry} view={view} />
          </Fragment>
        );
      })}
      {!isEmpty && !shown.length && (
        <div className="px-24 py-48 text-center text-detail text-text-faint">{nothingWords(view)}</div>
      )}
    </div>
  );
}

function nothingWords({ words, botId, tab }: InboxView) {
  if (words || botId) return 'Nothing matches.';
  if (tab === 'feed') return 'Your Feed is empty.';
  return tab === 'all' ? 'All caught up.' : 'Nothing here.';
}

function kindOf({ section, title }: Entry) {
  if (section === 'errors') return ' · Error';
  return section === 'needs' ? ` · ${title}` : '';
}

function ItemRow({ entry, view: { chosen, choose, team } }: { entry: Entry; view: InboxView }) {
  const { id, botId, botName, section, title, message, read, at } = entry;
  const isNeed = section === 'needs';
  return (
    <button
      type="button"
      data-inbox={id}
      onClick={() => choose(entry)}
      className={cn(
        'relative flex w-full gap-10 rounded-row py-10 ps-22 pe-10 text-left',
        chosen?.id === id ? 'bg-fill' : 'hover:bg-fill-faint',
      )}
    >
      {!read && <span className="absolute top-20 left-9 size-6 rounded-half bg-blue" />}
      <span className="mt-1 flex-none">
        <StillFace botId={botId} team={team} size={28} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="flex items-baseline gap-8">
          <span className="min-w-0 flex-1 truncate text-label leading-20 text-text-quiet">
            {botName + kindOf(entry)}
          </span>
          <span className="flex-none text-label leading-20 text-text-faint tabular-nums">
            {agoInWords(at)}
          </span>
        </span>
        <span
          className={cn(
            'block truncate text-detail',
            read ? 'font-medium text-text-soft' : 'font-semibold text-text',
          )}
        >
          {isNeed ? firstLine(message) : title || firstLine(message)}
        </span>
        {!isNeed && (
          <span className="line-clamp-2 text-label leading-17 text-text-faint">{title && message}</span>
        )}
      </span>
    </button>
  );
}
