import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Icon } from '@/components/Icon.tsx';
import { Footer, Sidebar, type SidebarBot } from '@/features/sidebar/index.ts';
import type { Bot, NewsOfUpdate } from '@shared/window.ts';
import { shortcutName } from '@/lib/commandKey.ts';
import { useStore } from '@/lib/Store.ts';
import { foldGroup, placeBot } from '../actions/arrangement.tsx';
import { showBotAgain } from '../actions/bots.tsx';
import { showChat } from '../actions/chat.ts';
import { toggleAccountMenu } from '../actions/menus.tsx';
import { openFinder } from '../actions/overlays.ts';
import { openPlace } from '../actions/places.ts';
import { openSettings } from '../actions/settings.ts';
import { actOnUpdate } from '../actions/updates.tsx';
import { account } from '../state/account.ts';
import { chatStore } from '../state/chatStore.ts';
import { drafts } from '../state/drafts.ts';
import { attempt } from '../state/note.ts';
import { placeStore } from '../state/place.ts';
import { boardQuery } from '../state/tasks.ts';
import { latestFirst, membersOf, team } from '../state/team.ts';
import { unseen } from '../state/unseen.ts';
import { useMeetingClock } from './useMeetingClock.ts';
import { WindowIcon } from './WindowIcon.tsx';

const ROUND = 'grid size-36 place-items-center rounded-half bg-raised text-text hover:bg-raised-hover';

export function OwnSidebar() {
  return (
    <aside className="flex min-h-0 flex-col border-0 border-r border-solid border-quiet-fill bg-side">
      <div className="window-drag flex h-60 flex-none items-center justify-end gap-10 px-16 py-12">
        <button
          type="button"
          onClick={openFinder}
          title={`Find anything (${shortcutName('K')})`}
          aria-label="Find anything"
          className={ROUND}
        >
          <Icon name="search" className="size-18" />
        </button>
        <button
          type="button"
          onClick={() => openPlace('hire')}
          title={`New Bot (${shortcutName('N')})`}
          aria-label="New Bot"
          data-tour="new-bot"
          className={ROUND}
        >
          <WindowIcon name="plus" />
        </button>
      </div>
      <div id="list" className="relative flex-1 overflow-y-auto px-12 pt-4 pb-12">
        <Bots />
      </div>
      <OwnFooter />
    </aside>
  );
}

function Bots() {
  const { main, agents, arrangement, live, handoffs, needs, unread } = useStore(team);
  const { name: place } = useStore(placeStore);
  const { botId } = useStore(chatStore);
  const words = useStore(drafts);
  const newFrom = useStore(unseen);
  const { data: board } = useQuery({ ...boardQuery, enabled: false });
  const meeting = useMeetingClock();
  const [wantsHidden, setWantsHidden] = useState(false);
  const stateOf = ({ id }: Bot): SidebarBot['state'] => {
    if (live.includes(id)) return 'work';
    if (handoffs[id]) return 'need';
    return newFrom.has(id) ? 'new' : '';
  };
  const bots = latestFirst(agents).map(bot => ({
    ...{ id: bot.id, name: bot.name, color: bot.color, shape: bot.shape, avatarUrl: bot.avatarUrl },
    ...{ members: membersOf(bot), isHidden: bot.hidden, state: stateOf(bot), draft: words[bot.id] ?? '' },
  }));
  return (
    <Sidebar
      news={{
        ...{ place: place === 'chat' ? botId : place, mainBot: main, bots, arrangement, meeting },
        ...{ inbox: needs + unread, tasks: board?.needs ?? 0 },
        isHiddenOpen: wantsHidden && bots.some(({ isHidden }) => isHidden),
      }}
      onOpenPlace={openPlace}
      onOpenBot={showChat}
      onPlaceBot={(...placed) => void attempt(() => placeBot(...placed))}
      onFoldGroup={(...folded) => void attempt(() => foldGroup(...folded))}
      onToggleHidden={() => setWantsHidden(!wantsHidden)}
      onShowAgain={id => void attempt(() => showBotAgain(id))}
    />
  );
}

function rowOfUpdate(update: NewsOfUpdate | null) {
  if (!update) return null;
  const progress = update.progress ?? null;
  if (update.available || progress) return { version: update.latest ?? '', progress, isDone: false };
  return update.updatedAt ? { version: update.current ?? '', progress, isDone: true } : null;
}

function OwnFooter() {
  const { name } = useStore(team);
  const { update } = useStore(account);
  const news = {
    initial: (name || 'Me').charAt(0).toUpperCase(),
    update: rowOfUpdate(update),
  };
  return (
    <Footer
      news={news}
      onAccount={toggleAccountMenu}
      onConnectApps={() => openSettings('plugins')}
      onUpdate={actOnUpdate}
    />
  );
}
