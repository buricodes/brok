import { useState } from 'react';
import { MeetingsPage } from '@/features/meetings/index.ts';
import { RoutinesPage } from '@/features/routines/index.ts';
import { TasksPage } from '@/features/tasks/index.ts';
import { useStore } from '@/lib/Store.ts';
import { openChat, showChat, writeTo } from '../actions/chat.ts';
import { chooseBot } from '../actions/chooseBot.tsx';
import { openComputerOf, openTakeOver } from '../actions/overlays.ts';
import { openSettings } from '../actions/settings.ts';
import { meetings } from '../state/meetings.ts';
import { attempt, note } from '../state/note.ts';
import { routinesPage } from '../state/routinesPage.ts';
import { tasksPage } from '../state/tasks.ts';
import { team } from '../state/team.ts';
import type { PlaceProps } from './placeProps.ts';

const IDEAS = [
  { text: 'Sum up what people wrote to me this week', field: /research|sage/i },
  {
    text: 'Find people who are asking for something like my app',
    field: /twitter|\bx\b|growth|scout/i,
  },
  { text: 'Download last month’s invoices into one folder', field: /computer|browser|pilot/i },
];

const ideas = () =>
  IDEAS.map(({ text, field }) => {
    const bot = team.bots.find(
      ({ id, purpose, name }) => id !== team.mainBot && field.test(`${purpose} ${name}`),
    );
    const note = bot ? `A good one for ${bot.name}` : 'Brok picks who does it';
    return { text, botId: bot?.id ?? team.mainBot, note };
  });

const lookUpTeam = () => {
  const { agents, main, live } = team.state;
  const bots = agents.map(bot => ({ ...bot, paused: !!bot.paused }));
  return { bots, mainBot: main, working: [...live], ideas: ideas() };
};

export const TasksPlace = () => (
  <TasksPage
    lookUpTeam={lookUpTeam}
    onReady={tasksPage.ready}
    onOpenChat={openChat}
    onOpenComputer={openComputerOf}
    onNotice={note}
  />
);

const routineTeam = () => ({ bots: team.state.agents, mainBot: team.mainBot });

export function RoutinesPlace({ options }: PlaceProps) {
  const [asked] = useState(() => routinesPage.start(options));
  return (
    <RoutinesPage
      team={routineTeam}
      asked={asked}
      onPage={routinesPage.ready}
      onSay={(words, botId) => void attempt(() => writeTo(botId, words))}
      onOpenChat={showChat}
      onTakeOver={openTakeOver}
      onOpenApps={() => openSettings('plugins')}
      onNote={note}
    />
  );
}

export function MeetingPlace({ options }: PlaceProps) {
  const { agents, main } = useStore(team);
  return (
    <MeetingsPage
      item={options.item}
      bots={agents}
      mainBot={main}
      keeper={meetings.keeper}
      chooseBot={chooseBot}
      onHome={meetings.keepHome}
      onOpenBot={showChat}
      onOpenSettings={openSettings}
      onNotice={note}
    />
  );
}
