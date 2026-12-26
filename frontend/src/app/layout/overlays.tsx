import { useEffect } from 'react';
import { TakeOver } from '@/features/computer/index.ts';
import { Finder } from '@/features/finder/index.ts';
import { Shortcuts } from '@/features/shortcuts/index.ts';
import { WelcomePage } from '@/features/welcome/index.ts';
import { INTERVIEW, INTERVIEW_WORDS } from '@/features/chat/index.ts';
import { lookOf } from '@shared/faces/index.ts';
import { macBridge } from '@/lib/macBridge.ts';
import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';
import { useStore } from '@/lib/Store.ts';
import { interview, writeTo } from '../actions/chat.ts';
import { readThings } from '../actions/finderThings.ts';
import { jumpTo } from '../actions/jump.ts';
import { endTakeOver, goHomeFromWelcome, showDuringWelcome } from '../actions/overlays.ts';
import { Part } from '../Part.tsx';
import { messageBox } from '../state/messageBox.ts';
import { attempt, note, PART_STOPPED } from '../state/note.ts';
import {
  finderStore,
  shortcutsStore,
  takeOverStore,
  welcomeStore,
  type WelcomeState,
} from '../state/overlays.ts';
import { chatBotOf, team } from '../state/team.ts';

const LEAVING_MS = 230;
const stopped = (leave: () => void) => () => {
  leave();
  note(PART_STOPPED);
};

export function OwnTakeOver() {
  const { botId, isOpen, visit } = useStore(takeOverStore);
  const { agents, main, live, handoffs } = useStore(team);
  const bot = agents.find(({ id }) => id === botId);
  if (!bot) return null;
  const news = {
    ...{ isOpen, bot: chatBotOf(bot), mainBot: main, isWorking: live.includes(botId) },
    handOff: handoffs[botId] ? (handoffs[botId].instruction ?? '') : null,
  };
  return (
    <Part key={visit} name="Taking over" onStopped={stopped(takeOverStore.drop)}>
      <TakeOver news={news} onEnd={endTakeOver} onProblem={note} />
    </Part>
  );
}

const askMainBot = (question: string) =>
  attempt(async () => {
    await writeTo(team.mainBot, question);
    await messageBox.send();
  });

export function OwnFinder() {
  if (!useStore(finderStore)) return null;
  return (
    <Part name="The finder" onStopped={stopped(finderStore.close)}>
      <Finder
        readThings={readThings}
        nameOf={team.nameOf}
        onAsk={askMainBot}
        onJump={jumpTo}
        onChoose={thing => {
          finderStore.close(false);
          void attempt(thing.run);
        }}
        onClose={finderStore.close}
      />
    </Part>
  );
}

export function OwnShortcuts() {
  if (!useStore(shortcutsStore)) return null;
  return (
    <Part name="The shortcuts" onStopped={stopped(shortcutsStore.close)}>
      <Shortcuts onClose={shortcutsStore.close} />
    </Part>
  );
}

const membersNow = () =>
  team.bots.map(bot => ({
    ...{ id: bot.id, name: bot.name, purpose: bot.purpose, isMain: bot.id === team.mainBot },
    ...lookOf(bot, team.mainBot),
  }));

export function OwnWelcome() {
  const welcome = useStore(welcomeStore);
  return welcome && <Welcome {...welcome} />;
}

function Welcome({ start, topics, item, isLeaving }: WelcomeState) {
  useEffect(() => {
    const press = (event: KeyboardEvent) => welcomeStore.handle?.key(event);
    addEventListener('keydown', press, true);
    return () => removeEventListener('keydown', press, true);
  }, []);
  useEffect(() => {
    if (!isLeaving) return;
    const leaving = setTimeout(welcomeStore.drop, prefersLessMotion() ? 0 : LEAVING_MS);
    return () => clearTimeout(leaving);
  }, [isLeaving]);
  const mac = macBridge();
  return (
    <Part name="Getting started" onStopped={stopped(welcomeStore.drop)}>
      <WelcomePage
        start={start}
        topics={topics}
        item={item}
        mainBot={team.mainBot}
        hasLights={!!mac}
        interview={INTERVIEW_IN_WELCOME}
        team={membersNow}
        pickFolders={mac && (() => mac.pickFolders())}
        onShowPlace={showDuringWelcome}
        onTeamChanged={team.refresh}
        onSaid={note}
        onReady={keepHandle}
        onLeaving={welcomeStore.leave}
        onGoHome={goHomeFromWelcome}
        onInterview={interview}
      />
    </Part>
  );
}

const INTERVIEW_IN_WELCOME = { title: INTERVIEW_WORDS, words: INTERVIEW };
const keepHandle = (handle: typeof welcomeStore.handle) => void (welcomeStore.handle = handle);
