import { useEffect, useEffectEvent, useRef } from 'react';
import { cn } from '@/lib/cn.ts';
import { ItemDetail } from './ItemDetail.tsx';
import { ItemList } from './ItemList.tsx';
import { menuFor, type FoldAway, type MenuOf } from './itemMenu.ts';
import { ListHead } from './ListHead.tsx';
import { useInboxKeys } from './useInboxKeys.ts';
import { useInboxView } from './useInboxView.ts';

interface InboxPageProps {
  wanted?: string;
  onMenu: (menuOf: MenuOf | null) => void;
  onOpenChat: (botId: string) => void;
  foldAway: FoldAway;
}

export function InboxPage({ wanted, onMenu, onOpenChat, foldAway }: InboxPageProps) {
  const page = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const view = useInboxView(wanted);
  const { chosen, team } = view;
  useInboxKeys(page, search, view);

  const menuOf = useEffectEvent((row: HTMLElement) => {
    const entry = view.entries.find(({ id }) => id === row.dataset.inbox);
    return entry ? menuFor(entry, view, onOpenChat, () => foldAway(row)) : null;
  });
  const offerMenu = useEffectEvent(onMenu);
  useEffect(() => {
    offerMenu(row => menuOf(row));
    return () => offerMenu(null);
  }, []);

  return (
    <div
      ref={page}
      className="flex h-full text-control text-text system-scrollbar motion-reduce:[&_*]:transition-none!"
    >
      <section
        className={cn(
          'flex min-h-0 flex-col',
          chosen ? 'w-400 flex-none border-r border-rule' : 'flex-1 *:mx-auto *:w-full *:max-w-760',
        )}
      >
        <ListHead view={view} search={search} />
        <ItemList view={view} />
      </section>
      {chosen && (
        <section className="min-w-0 flex-1 overflow-y-auto overscroll-contain">
          <ItemDetail key={chosen.id} entry={chosen} team={team} view={view} onOpenChat={onOpenChat} />
        </section>
      )}
    </div>
  );
}
