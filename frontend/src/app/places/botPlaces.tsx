import { FreshComputer } from '@/features/computer/index.ts';
import { HirePage } from '@/features/hire/index.ts';
import { FriendBotPage, ReadyPage, SharePage } from '@/features/share/index.ts';
import { SkillPage } from '@/features/skill/index.ts';
import { lookOf } from '@shared/faces/index.ts';
import { useStore } from '@/lib/Store.ts';
import { enter } from '@/lib/enter.ts';
import { makeBot, makeRoom } from '../actions/bots.tsx';
import { openChat, sayHello, showChat, writeTo } from '../actions/chat.ts';
import { openPlace } from '../actions/places.ts';
import { pickBotFile } from '../actions/sharing.ts';
import { attempt, note } from '../state/note.ts';
import { sidePanel } from '../state/sidePanel.ts';
import { listenToComputer } from '../state/signals.ts';
import { chatBotOf, team } from '../state/team.ts';
import { goToTop, type PlaceProps } from './placeProps.ts';

const UNKNOWN_BOT = { id: '', name: 'Your Bot', shape: '', color: '' };
const greet = (botId: string) => void sayHello(botId);

export const HirePlace = () => (
  <HirePage
    nameOf={team.nameOf}
    onTeamChanged={team.refresh}
    onSaid={note}
    onOpenChat={showChat}
    onSayHello={greet}
    onTalkItOver={words => void attempt(() => writeTo(team.mainBot, `I would like a Bot for this: ${words}`))}
    onMakeOne={makeBot}
    onSeeReady={() => openPlace('ready')}
    onNewRoom={makeRoom}
  />
);

export const ReadyPlace = () => (
  <ReadyPage
    nameOf={team.nameOf}
    onTeamChanged={team.refresh}
    onSayHello={greet}
    onPickFile={() => void attempt(pickBotFile)}
    onSaid={note}
  />
);

export function SharePlace({ options }: PlaceProps) {
  const { agents, main } = useStore(team);
  const bot = agents.find(({ id }) => id === options.agentId);
  if (!bot || bot.room) return null;
  const { id, name, purpose } = bot;
  return <SharePage bot={{ ...lookOf(bot, main), id, name, purpose }} onSaid={note} onTop={goToTop} />;
}

export const FriendPlace = ({ options }: PlaceProps) =>
  options.friend && (
    <FriendBotPage
      opened={options.friend}
      onTeamChanged={team.refresh}
      onSayHello={sayHello}
      onLeave={() => showChat(team.mainBot)}
      onSaid={note}
    />
  );

export function SkillPlace({ options }: PlaceProps) {
  const { main, agents } = useStore(team);
  const { agentId = '', item = '' } = options;
  const bot = agents.find(({ id }) => id === agentId);
  const shown = (page: HTMLElement) => {
    enter(page);
    goToTop();
  };
  const goBack = async () => {
    await openChat(agentId);
    sidePanel.open('info');
  };
  return (
    <SkillPage
      agentId={agentId}
      skillId={item}
      bot={bot ? chatBotOf(bot) : UNKNOWN_BOT}
      mainBot={main}
      onShown={shown}
      onTop={goToTop}
      onBack={() => void attempt(goBack)}
      onProblem={note}
    />
  );
}

export function FreshPlace({ options }: PlaceProps) {
  const { main, agents, live } = useStore(team);
  const { agentId = '' } = options;
  const bot = agents.find(({ id }) => id === agentId);
  if (!bot) return null;
  return (
    <FreshComputer
      bot={chatBotOf(bot)}
      mainBot={main}
      isWorking={live.includes(agentId)}
      listen={listenToComputer(agentId)}
      onShown={enter}
      onBack={() => showChat(agentId)}
      onProblem={note}
    />
  );
}
