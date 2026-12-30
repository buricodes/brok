import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState } from 'react';
import { Face } from '@/components/Face.tsx';
import { ScreenReaderStatus } from '@/components/ScreenReaderStatus.tsx';
import { TeamFace } from '@/components/TeamFace.tsx';
import type { MascotMood } from '@/lib/mascots/index.ts';
import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';
import type { ChatBot } from '../chat.ts';
import { nextLine } from './lines.ts';
import { failedScene, waitingScene } from './scene.ts';
import { ThoughtBubble } from './ThoughtBubble.tsx';
import { useScene } from './useScene.ts';

export type ChatWait = 'none' | 'slow' | 'failed' | 'leaving';

const ACTOR = 150;
const LEAVES_MS = 300;

interface WaitingChatProps {
  bot: ChatBot;
  mainBot: string;
  wait: Exclude<ChatWait, 'none'>;
  onTryAgain: () => void;
  onGone: () => void;
}

export function WaitingChat({ bot, mainBot, wait, onTryAgain, onGone }: WaitingChatProps) {
  const actor = useRef<HTMLDivElement>(null);
  const isLeaving = wait === 'leaving';
  const [steps] = useState(() =>
    wait === 'failed' ? failedScene() : waitingScene(nextLine(bot, mainBot), nextLine(bot, mainBot)),
  );
  const moment = useScene(steps);
  useLeaving(actor, isLeaving, onGone);
  return (
    <div
      data-waiting-bot={wait}
      className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-22 px-24"
    >
      {!isLeaving && <ScreenReaderStatus>{`Getting your chat with ${bot.name}`}</ScreenReaderStatus>}
      <div className="flex min-h-46 items-end">
        {!isLeaving && <ThoughtBubble moment={moment} onTryAgain={onTryAgain} />}
      </div>
      <div ref={actor} className="size-150 flex-none">
        <div className="size-full animate-actor motion-reduce:animate-none">
          <Actor bot={bot} mainBot={mainBot} mood={moment.mood} />
        </div>
      </div>
    </div>
  );
}

function Actor({ bot, mainBot, mood }: { bot: ChatBot; mainBot: string; mood: MascotMood }) {
  if (bot.isRoom || bot.avatarUrl) return <TeamFace mate={bot} mainBot={mainBot} size={ACTOR} />;
  return <Face bot={bot} mainBot={mainBot} size={ACTOR} place="wait" mood={mood} />;
}

function useLeaving(actor: React.RefObject<HTMLElement | null>, isLeaving: boolean, onGone: () => void) {
  const gone = useEffectEvent(onGone);
  useLayoutEffect(() => {
    if (isLeaving) flyToName(actor.current);
  }, [actor, isLeaving]);
  useEffect(() => {
    if (!isLeaving) return;
    const timer = setTimeout(() => gone(), LEAVES_MS);
    return () => clearTimeout(timer);
  }, [isLeaving]);
}

function flyToName(actor: HTMLElement | null) {
  if (!actor) return;
  const fades = { duration: 120, delay: 180, easing: 'ease-out', fill: 'both' } as const;
  if (prefersLessMotion()) return void actor.animate({ opacity: [1, 0] }, { ...fades, delay: 0 });
  const name = document.querySelector('#identBtn > span')?.getBoundingClientRect();
  if (name) {
    const from = actor.getBoundingClientRect();
    const x = name.x + name.width / 2 - from.x - from.width / 2;
    const y = name.y + name.height / 2 - from.y - from.height / 2;
    actor.animate(
      { transform: ['none', `translate(${x}px, ${y}px) scale(${name.width / from.width})`] },
      { duration: LEAVES_MS, easing: 'cubic-bezier(.2,0,0,1)', fill: 'forwards' },
    );
  }
  actor.animate({ opacity: [1, 0] }, fades);
}
