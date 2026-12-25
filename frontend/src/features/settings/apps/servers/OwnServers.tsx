import { useRef } from 'react';
import type { Plugins } from '@shared/plugins.ts';
import { Button } from '@/components/Button.tsx';
import { Fold } from '@/components/Fold.tsx';
import { TextButton } from '@/components/TextButton.tsx';
import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';
import { useSecondPress } from '@/lib/useSecondPress.ts';
import { useKeptState } from '@/lib/useKeptState.ts';
import { SettingRow } from '../../SettingRow.tsx';
import type { PluginChanges } from '../usePlugins.ts';
import { AddServer } from './AddServer.tsx';
import { POPULAR, type PopularServer } from './popular.ts';
import { ServerRow } from './ServerRow.tsx';
import type { NewServer } from './useNewServer.ts';

interface OwnServersProps {
  plugins: Plugins;
  changes: PluginChanges;
  newServer: NewServer;
}

export function OwnServers({ plugins, changes, newServer }: OwnServersProps) {
  const [isOpen, setIsOpen] = useKeptState('apps.own-servers', false);
  const { pressed, press } = useSecondPress();
  const box = useRef<HTMLDivElement>(null);
  const { servers, bots } = plugins;

  function pick(popular: PopularServer) {
    newServer.pick(popular);
    const page = box.current?.closest('[data-settings-page]');
    page?.scrollTo({ top: 0, behavior: prefersLessMotion() ? 'auto' : 'smooth' });
    if (!popular.command) box.current?.querySelector('textarea')?.focus({ preventScroll: true });
  }

  return (
    <div className="mt-34">
      <SettingRow
        title="Your own servers"
        note={servers.length ? `${servers.length} added` : 'For a service that gives you a key or a command'}
      >
        <Button aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
          {isOpen ? 'Close' : 'Show'}
        </Button>
      </SettingRow>
      <Fold isOpen={isOpen}>
        <div ref={box} className="pt-10">
          <AddServer newServer={newServer} />
        </div>
        {servers.map(server => (
          <ServerRow
            key={server.name}
            server={server}
            bots={bots}
            isAsked={pressed === server.name}
            changes={changes}
            onRemove={() => press(server.name, () => changes.removeServer(server.name))}
          />
        ))}
        <PopularServers onPick={pick} />
      </Fold>
    </div>
  );
}

const SHOWN_FIRST = 4;

function PopularServers({ onPick }: { onPick: (popular: PopularServer) => void }) {
  const [showsAll, setShowsAll] = useKeptState('apps.popular', false);
  return (
    <div className="mt-18">
      {POPULAR.slice(0, showsAll ? undefined : SHOWN_FIRST).map(popular => (
        <SettingRow key={popular.name} title={popular.name} note={popular.note}>
          <Button aria-label={`Add ${popular.name}`} onClick={() => onPick(popular)}>
            Add
          </Button>
        </SettingRow>
      ))}
      <TextButton onClick={() => setShowsAll(!showsAll)} className="mt-8">
        {showsAll ? 'Show fewer' : `Show ${POPULAR.length - SHOWN_FIRST} more`}
      </TextButton>
    </div>
  );
}
