import { useReducer, useState } from 'react';
import { ProblemNote } from '@/components/ProblemNote.tsx';
import { useRememberedCount } from '@/lib/useRememberedCount.ts';
import { SettingsPage } from '../SettingsPage.tsx';
import { AppLists } from './AppLists.tsx';
import { AppRulesView } from './rules/AppRulesView.tsx';
import { OwnServers } from './servers/OwnServers.tsx';
import { useNewServer } from './servers/useNewServer.ts';
import type { TeamMember } from '@/lib/team.ts';
import { TeamKeys, type ShownKey } from './team/TeamKeys.tsx';
import { Teams } from './team/Teams.tsx';
import { useAppChanges, useApps } from './useApps.ts';
import { WaitingApps } from './WaitingApps.tsx';
import { usePluginChanges, usePlugins } from './usePlugins.ts';

interface AppsSettingsProps {
  readTeam: () => TeamMember[];
  onTeamChanged: () => Promise<void>;
  onSaid: (message: string) => void;
}

export function AppsSettings({ readTeam, onTeamChanged, onSaid }: AppsSettingsProps) {
  const { data: apps, error: appsError } = useApps();
  const { data: plugins, error: pluginsError } = usePlugins();
  const [openApp, setOpenApp] = useState('');
  const [cameBackFrom, setCameBackFrom] = useState('');
  const appChanges = useAppChanges(onSaid);
  const pluginChanges = usePluginChanges(onSaid);
  const newServer = useNewServer(pluginChanges.addServer);
  const [shownKey, setShownKey] = useState<ShownKey>();
  const [, showNewTeam] = useReducer((version: number) => version + 1, 0);
  const isReady = apps && plugins;
  const connected = useRememberedCount('apps', 0, apps?.apps.length);

  if (isReady && openApp)
    return (
      <AppRulesView
        id={openApp}
        app={apps.apps.find(app => app.id === openApp)}
        team={readTeam()}
        mainBot={apps.main}
        onBack={() => {
          setCameBackFrom(openApp);
          setOpenApp('');
        }}
      />
    );
  return (
    <SettingsPage
      title="Apps"
      description="What your Bots can work with. They ask you before they change anything."
    >
      {isReady ? (
        <>
          <AppLists
            apps={apps}
            team={readTeam()}
            changes={appChanges}
            cameBackFrom={cameBackFrom}
            onOpenRules={setOpenApp}
          />
          <OwnServers plugins={plugins} changes={pluginChanges} newServer={newServer} />
          <TeamKeys
            plugins={plugins}
            changes={pluginChanges}
            shownKey={shownKey}
            onShowKey={setShownKey}
            onSaid={onSaid}
          />
          <Teams changes={pluginChanges} onTeamChanged={() => void onTeamChanged().then(showNewTeam)} />
        </>
      ) : (
        <NotReady connected={connected} problems={[pluginsError, appsError]} />
      )}
    </SettingsPage>
  );
}

function NotReady({ problems, connected }: { problems: (Error | null)[]; connected: number }) {
  const found = problems.filter(problem => problem !== null);
  if (!found.length) return <WaitingApps connected={connected} />;
  return found.map((problem, index) => <ProblemNote key={index} message={problem.message} />);
}
