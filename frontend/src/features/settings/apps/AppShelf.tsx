import { useState } from 'react';
import type { Apps, OfferedApp } from '@shared/apps.ts';
import { Button } from '@/components/Button.tsx';
import { Fold } from '@/components/Fold.tsx';
import { Input } from '@/components/Input.tsx';
import { useFocusAfterSwap } from '@/lib/useFocusAfterSwap.ts';
import { AppMark } from '@/components/AppMark.tsx';
import { LinkForm } from './LinkForm.tsx';
import { ListHeading } from './ListHeading.tsx';

const SHOWN_FIRST = 8;
const LAST_DELAYED = 14;

interface AppShelfProps {
  apps: Apps;
  search: string;
  showsAll: boolean;
  isLinkOpen: boolean;
  onSearch: (search: string) => void;
  onShowAll: () => void;
  onLinkOpen: (isOpen: boolean) => void;
  onConnect: (id: string, row: HTMLElement) => void;
  onConnectLink: (link: string) => Promise<void>;
}

export function AppShelf(props: AppShelfProps) {
  const { apps, search, showsAll, isLinkOpen, onSearch, onShowAll, onLinkOpen, onConnect, onConnectLink } =
    props;
  const [link, setLink] = useState('');
  const { ref: buttons, onClick: rememberPress } = useFocusAfterSwap(showsAll);
  const connected = new Set(apps.apps.map(app => app.kind));
  const free = apps.catalog.filter(app => !connected.has(app.id));
  const wanted = search.trim().toLowerCase();
  const found = wanted ? free.filter(app => matches(app, wanted)) : free;
  const shown = showsAll || wanted ? found : found.slice(0, SHOWN_FIRST);
  return (
    <section>
      <ListHeading title="Add an app">
        <Input
          type="search"
          placeholder="Find an app"
          aria-label="Find an app"
          spellCheck={false}
          value={search}
          onChange={event => onSearch(event.target.value)}
          className="w-200"
        />
      </ListHeading>
      <div className="grid grid-cols-[repeat(2,minmax(0,1fr))] gap-x-48 max-[901px]:grid-cols-[minmax(0,1fr)]">
        {shown.map((app, index) => (
          <OfferedRow
            key={app.id}
            app={app}
            index={index}
            fault={apps.faults[app.id]}
            onConnect={row => onConnect(app.id, row)}
          />
        ))}
      </div>
      {!found.length && (
        <p role="status" className="pt-20 pb-4 text-pretty text-dim">
          {wanted
            ? `Nothing called “${search.trim()}” here. Zapier may have it, or add it with a link.`
            : 'You have connected every app on the list.'}
        </p>
      )}
      <div ref={buttons} className="mt-14 flex flex-none animate-side-in items-center gap-8">
        {!wanted && !showsAll && free.length > SHOWN_FIRST && (
          <Button
            onClick={() => {
              rememberPress();
              onShowAll();
            }}
          >{`Show all ${free.length}`}</Button>
        )}
        <Button aria-expanded={isLinkOpen} onClick={() => onLinkOpen(!isLinkOpen)}>
          Paste a link
        </Button>
      </div>
      <Fold isOpen={isLinkOpen}>
        <LinkForm
          link={link}
          onType={setLink}
          onConnect={onConnectLink}
          onConnected={() => onLinkOpen(false)}
        />
      </Fold>
    </section>
  );
}

const matches = ({ name, words }: OfferedApp, wanted: string) =>
  name.toLowerCase().includes(wanted) || words.includes(wanted);

interface OfferedRowProps {
  app: OfferedApp;
  index: number;
  fault: string | undefined;
  onConnect: (row: HTMLElement) => void;
}

function OfferedRow({ app, index, fault, onConnect }: OfferedRowProps) {
  const note = fault || (app.id === 'zapier' ? 'Slack, Gmail, Sheets, GitHub and more' : '');
  return (
    <div
      data-glide={`offered-${app.id}`}
      style={{ animationDelay: `${Math.min(index, LAST_DELAYED) * 28}ms` }}
      className="group/offer relative flex min-h-58 animate-app-enter items-center gap-14 border-b border-hairline py-6"
    >
      <AppMark
        kind={app.id}
        name={app.name}
        size={24}
        logoClassName="transition-transform duration-320 ease-spring group-hover/offer:[transform:translateY(-2px)_scale(1.12)_rotate(-4deg)]"
      />
      <div className="min-w-0 flex-1">
        <b className="block text-option font-strong wrap-anywhere">{app.name}</b>
        {note && (
          <small
            className={`block animate-word-in text-note wrap-anywhere ${fault ? 'text-amber' : 'text-dim'}`}
          >
            {note}
          </small>
        )}
      </div>
      <Button
        aria-label={`${fault ? 'Try again with' : 'Connect'} ${app.name}`}
        onClick={event => {
          const row = event.currentTarget.closest<HTMLElement>('[data-glide]');
          if (row) onConnect(row);
        }}
      >
        {fault ? 'Try again' : 'Connect'}
      </Button>
    </div>
  );
}
