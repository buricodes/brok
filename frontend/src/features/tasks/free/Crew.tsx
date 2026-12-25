import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react';
import { cn } from '@/lib/cn.ts';
import { useStore } from '@/lib/Store.ts';
import { CrewGame } from '../motion/CrewGame.ts';
import { TaskFace } from '../rows/TaskFace.tsx';
import { crewOf } from '../team.ts';
import { useTasks } from '../TasksContext.ts';
import { newTask } from '../view.ts';

const LETTERS_PER_HOP = 5;

export function Crew() {
  const { team, actions } = useTasks();
  const crew = useRef<HTMLDivElement>(null);
  const ball = useRef<HTMLElement>(null);
  useCrewGame(crew, ball);
  return (
    <div ref={crew} data-crew className="relative mx-auto flex h-190 w-crew items-end justify-between">
      {crewOf(team).map(bot => {
        const isMain = bot.id === team.mainBot;
        return (
          <button
            key={bot.id}
            type="button"
            data-main={isMain || undefined}
            aria-label={isMain ? 'Let Brok choose who does it' : `Give ${bot.name} a job`}
            onClick={() => actions.chooseBot(bot.id)}
            className={cn(
              'group/player relative grid min-w-0 shrink grow-0 place-items-center pb-8',
              'after:absolute after:bottom-3 after:h-6 after:w-3/5 after:rounded-half after:bg-black after:opacity-55',
              isMain ? 'basis-96' : 'basis-72',
            )}
          >
            <TaskFace
              bot={bot}
              size={isMain ? 84 : 56}
              place="crew"
              className="z-1 group-hover/player:scale-110 group-hover/player:-rotate-8"
            />
          </button>
        );
      })}
      <i
        ref={ball}
        aria-hidden="true"
        className="crew-ball pointer-events-none absolute top-0 left-0 z-2 size-18 rounded-half"
      />
    </div>
  );
}

function useCrewGame(crew: RefObject<HTMLElement | null>, ball: RefObject<HTMLElement | null>) {
  const { team, actions } = useTasks();
  const { text, botId } = useStore(newTask);
  const game = useRef<CrewGame | null>(null);
  const heard = useRef(text);

  useLayoutEffect(() => {
    if (!crew.current || !ball.current) return;
    const started = new CrewGame(crew.current, ball.current, () => !!newTask.state.text);
    game.current = started;
    started.start();
    return () => started.stop();
  }, [crew, ball]);

  useEffect(() => {
    const before = heard.current;
    if (before === text) return;
    heard.current = text;
    if (!before !== !text) game.current?.noticeTyping(!!text);
    else if (text.length % LETTERS_PER_HOP === 0) actions.hopInCrew(botId ?? team.mainBot, 9);
  }, [text, botId, team.mainBot, actions]);
}
