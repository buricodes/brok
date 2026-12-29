import { useLayoutEffect, useRef, type CSSProperties } from 'react';
import type { NotchBot, NotchNews, WorkingBot } from '@shared/notch.ts';
import type { MascotMood } from '@/lib/mascots/index.ts';
import { NotchFace } from '../parts/NotchFace.tsx';
import { useHasChanged } from '../parts/useHasChanged.ts';
import { colorIn } from '../state/bots.ts';
import { useNotch } from '../state/useNotch.ts';
import { CodeScene, DownloadScene, TestScene, ThinkScene, WebScene } from './scenes.tsx';
import { TeamGraph } from './TeamGraph.tsx';
import { WaitingLine } from './WaitingLine.tsx';

const LOOP_MS = 4800;
const FACE_SIZE = 40;
const MOST_MATES = 3;
const POSES: Record<string, string> = {
  think: 'wk-think',
  code: 'wk-type',
  web: 'wk-look',
  down: 'wk-catch',
  test: 'wk-look',
  talk: 'wk-hub',
};

const MOODS: Record<string, MascotMood> = { think: 'thinking', test: 'thinking', talk: 'talking' };

function matesOf({ id, step }: WorkingBot, { bots }: NotchNews) {
  const isNamed = ({ name }: NotchBot) => new RegExp(`\\b${name.replace(/[^\w ]/g, '.')}\\b`, 'i').test(step);
  const others = bots.filter(bot => bot.id !== id);
  const named = others.filter(isNamed);
  return [...named, ...others.filter(bot => !isNamed(bot))].slice(0, MOST_MATES);
}

function Scene({ kind, mates }: { kind: string; mates: NotchBot[] }) {
  switch (kind) {
    case 'think':
      return <ThinkScene />;
    case 'code':
      return <CodeScene />;
    case 'web':
      return <WebScene />;
    case 'down':
      return <DownloadScene />;
    case 'test':
      return <TestScene />;
    case 'talk':
      return <TeamGraph mates={mates} />;
    default:
      return <WaitingLine kind={kind} />;
  }
}

export function WorkScene({ bot }: { bot: WorkingBot }) {
  const { news } = useNotch();
  const isLater = useHasChanged(bot.kind);
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    box.current?.style.setProperty('--t', `${-(performance.now() % LOOP_MS)}ms`);
  }, [bot.kind]);
  return (
    <div
      key={bot.kind}
      ref={box}
      className={isLater ? 'wk new' : 'wk'}
      data-kind={bot.kind}
      style={{ '--c': colorIn(news, bot) } as CSSProperties}
      aria-hidden="true"
    >
      <NotchFace
        bot={bot}
        size={FACE_SIZE}
        mood={MOODS[bot.kind] ?? 'working'}
        className={POSES[bot.kind] ?? 'wk-gulp'}
      />
      <Scene kind={bot.kind} mates={matesOf(bot, news)} />
    </div>
  );
}
