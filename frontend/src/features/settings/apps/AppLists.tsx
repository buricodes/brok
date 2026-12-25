import { useEffect, useEffectEvent, useState } from 'react';
import type { Apps } from '@shared/apps.ts';
import { useKeptState } from '@/lib/useKeptState.ts';
import type { AppRowActs } from './AppRow.tsx';
import { AppShelf } from './AppShelf.tsx';
import { ConnectedApps } from './ConnectedApps.tsx';
import { foldAway } from './moves.ts';
import type { TeamMember } from '@/lib/team.ts';
import type { AppChanges } from './useApps.ts';
import { useArrivals } from './useArrivals.ts';
import { useMovingRows } from './useMovingRows.ts';

interface AppListsProps {
  apps: Apps;
  team: TeamMember[];
  changes: AppChanges;
  cameBackFrom: string;
  onOpenRules: (id: string) => void;
}

export function AppLists({ apps, team, changes, cameBackFrom, onOpenRules }: AppListsProps) {
  const [search, setSearch] = useState('');
  const [showsAll, setShowsAll] = useKeptState('apps.shows-all', false);
  const [wide, setWide] = useKeptState<Record<string, boolean>>('apps.wide', {});
  const [renaming, setRenaming] = useKeptState('apps.renaming', '');
  const [startedRenaming, setStartedRenaming] = useState('');
  const [asked, setAsked] = useState('');
  const [isLinkOpen, setIsLinkOpen] = useState(false);
  const { box, depart, forget } = useMovingRows();
  const arrived = useArrivals(apps.apps, app => {
    if (app.kind !== app.id) setRenaming(app.id);
  });

  const focusApp = useEffectEvent(() => {
    if (cameBackFrom)
      box.current?.querySelector<HTMLElement>(`[data-app="${CSS.escape(cameBackFrom)}"] button`)?.focus();
  });
  useEffect(() => focusApp(), []);

  function connect(id: string, row: HTMLElement) {
    setSearch('');
    if (!apps.apps.some(app => app.id === id)) depart(id, row);
    changes.connect(id);
  }

  const acts: AppRowActs = {
    onAsk: setAsked,
    onKeep: () => setAsked(''),
    onAddAnother(id) {
      setAsked('');
      changes.addAnother(id);
    },
    onStartRename(id) {
      setAsked('');
      setStartedRenaming(id);
      setRenaming(id);
    },
    onRename: (id, name) =>
      void changes.rename(id, name).then(isSaved => {
        if (isSaved) setRenaming('');
      }),
    onOpenRules,
    onOpenAgain: changes.openAgain,
    onCancel: changes.cancel,
    onConnect: connect,
    async onDisconnect(id, row) {
      await foldAway(row);
      forget(id);
      if (await changes.disconnect(id)) setAsked('');
    },
    onLetIn: changes.letIn,
    onWiden: id => setWide({ ...wide, [id]: !wide[id] }),
  };

  return (
    <div ref={box}>
      <ConnectedApps
        apps={apps.apps}
        team={team}
        mainBot={apps.main}
        arrived={arrived}
        asked={asked}
        renaming={renaming}
        startedRenaming={startedRenaming}
        wide={wide}
        acts={acts}
      />
      <AppShelf
        apps={apps}
        search={search}
        showsAll={showsAll}
        isLinkOpen={isLinkOpen}
        onSearch={setSearch}
        onShowAll={() => setShowsAll(true)}
        onLinkOpen={setIsLinkOpen}
        onConnect={connect}
        onConnectLink={changes.connectLink}
      />
    </div>
  );
}
