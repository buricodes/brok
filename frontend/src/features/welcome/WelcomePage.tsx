import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { topicsSchema } from '@shared/helpers.ts';
import { welcomeSchema } from '@shared/welcome.ts';
import { cn } from '@/lib/cn.ts';
import { useStore } from '@/lib/Store.ts';
import { Desk } from './desk/Desk.ts';
import { firstState } from './desk/firstState.ts';
import { goTo, pressKey } from './desk/moves.ts';
import { showsFirstJobs, type Screen, type WelcomeState } from './desk/state.ts';
import type { Outside, WelcomeHandle } from './desk/window.ts';
import { FirstScreen } from './first/FirstScreen.tsx';
import { StartScreen } from './first/StartScreen.tsx';
import { HelpersScreen } from './helpers/HelpersScreen.tsx';
import { enter } from './parts/motion.ts';
import { TopBar } from './parts/TopBar.tsx';
import { SetupScreen } from './setup/SetupScreen.tsx';
import { watchSetup } from './setup/watchSetup.ts';
import { greetInTurn } from './team/greetInTurn.ts';
import { TeamScreen } from './team/TeamScreen.tsx';
import { Tour } from './tour/Tour.tsx';
import { WeekScreen } from './week/WeekScreen.tsx';

interface WelcomePageProps extends Outside {
  start: unknown;
  topics: unknown;
  item?: string;
  onReady: (handle: WelcomeHandle) => void;
}

const FIRST_STOP = '[data-first-stop]:not(:disabled)';

async function begin(desk: Desk, screen: Screen) {
  if (screen === 'team') {
    desk.hold({ screen });
    desk.enter();
    greetInTurn(desk);
  } else await goTo(desk, screen);
  watchSetup(desk);
}

function useDesk({ start, topics, item, onReady, ...outside }: WelcomePageProps) {
  const [{ desk, screen }] = useState(() => {
    const first = firstState({
      welcome: welcomeSchema.parse(start),
      topics: topicsSchema.parse(topics),
      askedItem: item,
      outside,
    });
    return { desk: new Desk(first.state, outside), screen: first.screen };
  });
  useLayoutEffect(() => {
    onReady({ key: event => pressKey(desk, event) });
    void begin(desk, screen);
    return () => desk.stop();
  }, [desk, screen, onReady]);
  return desk;
}

function useEntrance(root: RefObject<HTMLElement | null>, { entrances }: WelcomeState) {
  useLayoutEffect(() => {
    const box = root.current;
    if (!entrances || !box) return;
    box.scrollTo?.({ top: 0 });
    enter(box);
    (box.querySelector<HTMLElement>(FIRST_STOP) ?? box).focus({ preventScroll: true });
  }, [root, entrances]);
}

const SCREENS = {
  team: TeamScreen,
  week: WeekScreen,
  helpers: HelpersScreen,
  setup: SetupScreen,
  first: FirstScreen,
};

function Shown({ desk, state }: { desk: Desk; state: WelcomeState }) {
  if (!state.screen) return null;
  if (state.screen === 'tour') return <Tour desk={desk} state={state} />;
  const showsJobs = state.screen === 'first' && showsFirstJobs(state) && !state.isSent;
  const Current = showsJobs ? StartScreen : SCREENS[state.screen];
  return (
    <>
      <TopBar desk={desk} state={state} />
      <Current desk={desk} state={state} />
    </>
  );
}

export function WelcomePage(props: WelcomePageProps) {
  const desk = useDesk(props);
  const state = useStore(desk);
  const root = useRef<HTMLDivElement>(null);
  useEntrance(root, state);
  const isTouring = state.screen === 'tour';
  return (
    <div
      ref={root}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="Getting started with Brok"
      className={cn(
        'fixed inset-0 z-60 animate-welcome-in overscroll-contain font-sans text-welcome text-text',
        'welcome-base welcome-calm',
        isTouring ? 'block overflow-hidden' : 'grid grid-rows-[64px_minmax(0,1fr)] overflow-auto bg-page',
        state.isLeaving && 'opacity-0 transition-opacity duration-220',
      )}
    >
      <Shown desk={desk} state={state} />
    </div>
  );
}
