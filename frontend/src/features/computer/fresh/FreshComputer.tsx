import { useEffect, useEffectEvent, useRef } from 'react';
import type { TeamMate } from '@/components/TeamFace.tsx';
import { Ask } from './Ask.tsx';
import { Progress } from './Progress.tsx';
import { ScreenPicture } from './ScreenPicture.tsx';
import { useFreshStart, type ListenToComputer } from './useFreshStart.ts';

interface FreshComputerProps {
  bot: TeamMate;
  mainBot: string;
  isWorking: boolean;
  listen: ListenToComputer;
  onShown: (page: HTMLElement) => void;
  onBack: () => void;
  onProblem: (problem: string) => void;
}

export function FreshComputer({ bot, mainBot, onShown, onBack, ...rest }: FreshComputerProps) {
  const page = useRef<HTMLDivElement>(null);
  const fresh = useFreshStart({ agentId: bot.id, ...rest });
  const show = useEffectEvent(onShown);
  useEffect(() => {
    if (page.current) show(page.current);
  }, []);
  const isDone = fresh.step === 'done';
  return (
    <div
      ref={page}
      className="mx-auto max-w-fresh px-24 pb-56 text-option [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-2 [&_button:focus-visible]:outline-pink-soft"
    >
      <ScreenPicture
        bot={bot}
        mainBot={mainBot}
        pictures={fresh.pictures}
        isStarting={!!fresh.step}
        isDone={isDone}
      />
      {fresh.step ? (
        <Progress name={bot.name} step={fresh.step} onDone={onBack} />
      ) : (
        <Ask name={bot.name} fresh={fresh} onCancel={onBack} />
      )}
    </div>
  );
}
