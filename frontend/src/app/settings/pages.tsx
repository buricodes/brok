import type { ReactNode } from 'react';
import {
  AppsSettings,
  BackupSettings,
  BotsSettings,
  GeneralSettings,
  GoogleSettings,
  KeysSettings,
  LoginsSettings,
  MacSettings,
  ModelsSettings,
  RulesSettings,
  UsageSettings,
  VoiceSettings,
} from '@/features/settings/index.ts';
import { faceFillOf } from '@/lib/faces/colors.ts';
import { lookOf } from '@shared/faces/index.ts';
import { useStore } from '@/lib/Store.ts';
import { interview, readModelAgain } from '../actions/chat.ts';
import { openWelcome } from '../actions/overlays.ts';
import { openSettings } from '../actions/settings.ts';
import { showUpdate } from '../actions/updates.tsx';
import { refresh } from '../queries.ts';
import { account } from '../state/account.ts';
import { messageBox } from '../state/messageBox.ts';
import { attempt, note } from '../state/note.ts';
import { settingsStore } from '../state/settings.ts';
import { team } from '../state/team.ts';

const go = { onGoTo: openSettings, onSaid: note };
const refreshTeam = () => void attempt(team.refresh);

const mainBotFirst = () =>
  team.bots.toSorted((one, other) => Number(other.id === team.mainBot) - Number(one.id === team.mainBot));

const knownTeam = () => ({ bots: mainBotFirst().filter(bot => !bot.room), mainBot: team.mainBot });

function useTeamProps() {
  const { main } = useStore(team);
  const members = mainBotFirst().map(({ id, name, color, shape, avatarUrl }) => ({
    ...{ id, name, color, shape, picture: avatarUrl },
  }));
  return { team: members, mainBot: main, onSaid: note };
}

function General() {
  const { name } = useStore(team);
  return (
    <GeneralSettings
      name={name}
      onNameSaved={team.refresh}
      onPreferenceChange={messageBox.applyPreferences}
      onInterview={() => void attempt(interview)}
      onGettingStarted={() => void attempt(() => openWelcome())}
      onUpdateChecked={account.loadUpdate}
      onShowUpdate={showUpdate}
      onProblem={note}
    />
  );
}

function Rules() {
  const { agents, main } = useStore(team);
  return <RulesSettings team={agents} mainBot={main} onProblem={note} />;
}

function Voice() {
  const { main } = useStore(team);
  const bot = team.find(main) ?? { id: main };
  const face = { shape: lookOf(bot, main).shape, color: faceFillOf(bot, main) };
  return <VoiceSettings face={face} onGoTo={openSettings} onProblem={note} />;
}

const Logins = () => <LoginsSettings {...useTeamProps()} />;
const Google = () => <GoogleSettings {...useTeamProps()} />;

export const SETTINGS_PAGES: Record<string, () => ReactNode> = {
  general: General,
  models: () => <ModelsSettings {...go} known={knownTeam()} onModelChanged={id => void readModelAgain(id)} />,
  keys: () => <KeysSettings {...go} onAccountChanged={() => void refresh('usage-week')} />,
  usage: () => <UsageSettings {...go} />,
  bots: () => <BotsSettings {...go} known={knownTeam()} onTeamChanged={refreshTeam} />,
  rules: Rules,
  voice: Voice,
  plugins: () => <AppsSettings readTeam={mainBotFirst} onTeamChanged={team.refresh} onSaid={note} />,
  logins: Logins,
  google: Google,
  mac: () => <MacSettings onPermissionsUnknown={settingsStore.noticePermissions} onSaid={note} />,
  backup: () => <BackupSettings onSaid={note} />,
};
