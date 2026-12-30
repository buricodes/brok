import { useState, type RefObject } from 'react';
import { Icon } from '@/components/Icon.tsx';
import { cn } from '@/lib/cn.ts';
import { wait } from '@/lib/wait.ts';
import { countFor, TABS } from './entries.ts';
import { StillFace } from './StillFace.tsx';
import type { InboxView } from './useInboxView.ts';
import { WaitingBotChips } from './WaitingInbox.tsx';

const NOTHING_NEW_MS = 2500;

interface ListHeadProps {
  view: InboxView;
  search: RefObject<HTMLInputElement | null>;
}

export function ListHead({ view, search }: ListHeadProps) {
  return (
    <div className="flex flex-col gap-12 px-18 pt-22 pb-10">
      <div className="flex items-center justify-between">
        <h1 className="m-0 text-heading leading-20 font-semibold">Inbox</h1>
        <span className="flex gap-6">
          <BriefButton view={view} />
          <GhostButton onClick={() => void view.changes.readAll()}>Mark all read</GhostButton>
        </span>
      </div>
      <label className="flex h-34 items-center gap-8 rounded-field border border-transparent bg-raised px-12 focus-within:border-fill">
        <Icon name="search" className="size-15 flex-none text-text-faint [stroke-linecap:round]" />
        <input
          ref={search}
          type="text"
          placeholder="Search updates"
          autoComplete="off"
          value={view.words}
          onChange={event => view.setWords(event.target.value)}
          className="min-w-0 flex-1 border-0 bg-transparent text-detail text-text outline-none placeholder:text-text-faint"
        />
      </label>
      <Filters view={view} />
      <BotFilter view={view} />
    </div>
  );
}

function BriefButton({ view: { changes, setTab, chooseId } }: { view: InboxView }) {
  const [words, setWords] = useState('Brief me now');
  const isWriting = words === 'Writing…';

  async function write() {
    setWords('Writing…');
    const id = await changes.makeBrief();
    setTab('all');
    if (id) chooseId(id);
    else {
      setWords('Nothing new in Feed');
      await wait(NOTHING_NEW_MS);
    }
    setWords('Brief me now');
  }
  return (
    <GhostButton isDisabled={isWriting} onClick={() => void write()}>
      {words}
    </GhostButton>
  );
}

interface GhostButtonProps {
  isDisabled?: boolean;
  onClick: () => void;
  children: string;
}

function GhostButton({ isDisabled, onClick, children }: GhostButtonProps) {
  return (
    <button
      type="button"
      disabled={isDisabled}
      onClick={onClick}
      className="rounded-pill bg-fill-faint px-10 py-5 text-label leading-20 font-medium text-text-soft transition-[background-color] duration-150 ease-calm hover:bg-fill hover:text-text active:scale-97"
    >
      {children}
    </button>
  );
}

function Filters({ view: { entries, tab, setTab } }: { view: InboxView }) {
  const counted = TABS.map(([name, label]) => ({ name, label, count: countFor(entries, name) }));
  return (
    <div className="flex flex-wrap gap-6">
      {counted
        .filter(({ name, count }) => count || name === 'all' || name === 'feed')
        .map(({ name, label, count }) => (
          <button
            key={name}
            type="button"
            onClick={() => setTab(name)}
            className={cn(
              'inline-flex h-28 items-center gap-6 rounded-pill px-11 py-0 text-label leading-20 font-medium transition-[background-color,color] duration-150 ease-calm active:scale-97',
              tab === name
                ? 'bg-text text-page'
                : 'bg-fill-faint text-text-quiet hover:bg-fill hover:text-text',
            )}
          >
            {label}
            {count > 0 && (
              <span className={cn('tabular-nums', tab === name ? 'text-page-soft' : 'text-text-faint')}>
                {count}
              </span>
            )}
          </button>
        ))}
    </div>
  );
}

function BotFilter({ view: { entries, team, botId, toggleBot, isEmpty } }: { view: InboxView }) {
  const seen = new Set(entries.map(entry => entry.botId));
  const bots = [...seen].flatMap(id => team?.bots.find(bot => bot.id === id) ?? []);
  return (
    <div className="flex gap-4 overflow-x-auto [scrollbar-width:none]">
      {isEmpty && <WaitingBotChips />}
      {bots.length > 1 &&
        bots.map(({ id, name }) => (
          <button
            key={id}
            type="button"
            title={name}
            onClick={() => toggleBot(id)}
            className={cn(
              'grid size-32 flex-none place-items-center rounded-half px-6 py-1 transition-[opacity,background-color] duration-150 ease-calm',
              botId === id ? 'bg-fill opacity-100' : 'opacity-45 hover:opacity-80',
            )}
          >
            <StillFace botId={id} team={team} size={24} />
          </button>
        ))}
    </div>
  );
}
