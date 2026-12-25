import { useLayoutEffect, useRef } from 'react';
import { Face } from '@/components/Face.tsx';
import { cn } from '@/lib/cn.ts';
import { colorOfBot } from '@/lib/faces/colors.ts';
import { goTo } from '../desk/moves.ts';
import type { TeamMember } from '../desk/window.ts';
import { Arrow } from '../parts/Arrow.tsx';
import { Button } from '../parts/Button.tsx';
import { swapIn } from '../parts/motion.ts';
import { Title } from '../parts/Title.tsx';
import type { ScreenProps } from '../screenProps.ts';
import { crewOf, introductionOf } from './crew.ts';
import { showBot } from './greetInTurn.ts';

const YOURS = 'mine';
const ABOUT_YOURS = 'are up to you. Pick a face, a name and a job whenever you need one more.';

function YourOwn() {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className="block aspect-square w-full">
      <path
        d="M20 5c9 0 15 6 15 15s-6 15-15 15S5 29 5 20 11 5 20 5z"
        fill="none"
        strokeWidth={1.4}
        strokeDasharray="4 4"
        strokeLinecap="round"
        className="animate-welcome-dash stroke-drawing"
      />
      <path d="M20 14v12M14 20h12" strokeWidth={1.8} strokeLinecap="round" className="stroke-text" />
    </svg>
  );
}

interface CrewButtonProps {
  name: string;
  color: string | undefined;
  bot?: TeamMember;
  isChosen: boolean;
  onChoose: () => void;
}

function CrewButton({ name, color, bot, isChosen, onChoose }: CrewButtonProps) {
  return (
    <button
      type="button"
      aria-pressed={isChosen}
      onClick={onChoose}
      style={{ color }}
      className="group/crew relative grid w-[clamp(84px,10.4vw,132px)] justify-items-center gap-12 pt-10 pb-8 text-center text-welcome-button font-semibold max-spread:w-84"
    >
      <span data-in="hop" className="grid w-full justify-items-center">
        <span
          className={cn(
            'block w-full max-w-112 origin-bottom welcome-face-motion',
            isChosen
              ? 'transform-[translateY(-14px)_scale(1.1)]'
              : !bot && 'hover:transform-[translateY(-6px)]',
          )}
        >
          {bot ? (
            <span className="block pb-6">
              <span className="block aspect-square">
                <Face bot={bot} mainBot="" place="ob-" />
              </span>
            </span>
          ) : (
            <YourOwn />
          )}
        </span>
      </span>
      <span className="text-text">{name}</span>
      <small
        className={cn(
          'absolute -bottom-3 left-1/2 -ml-12 h-3 w-24 rounded-mark bg-current transition-transform duration-320 ease-out',
          !isChosen && 'scale-x-0',
        )}
      />
    </button>
  );
}

interface CrewProps {
  crew: TeamMember[];
  chosen: string | undefined;
  onChoose: (id: string) => void;
}

function Crew({ crew, chosen, onChoose }: CrewProps) {
  return (
    <div
      role="group"
      aria-label="Your Bots"
      className="flex flex-wrap items-end justify-center gap-[clamp(4px,1.6vw,22px)]"
    >
      {crew.map(bot => (
        <CrewButton
          key={bot.id}
          bot={bot}
          name={bot.name}
          color={colorOfBot(bot.color)}
          isChosen={chosen === bot.id}
          onChoose={() => onChoose(bot.id)}
        />
      ))}
      <CrewButton name="Yours" color="#d9d9db" isChosen={chosen === YOURS} onChoose={() => onChoose(YOURS)} />
    </div>
  );
}

export function TeamScreen({ desk, state }: ScreenProps) {
  const words = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => {
    if (state.greetings) swapIn(words.current);
  }, [state.greetings]);
  const crew = crewOf(desk.outside);
  const isYours = state.bot === YOURS;
  const shown = crew.find(bot => bot.id === state.bot) ?? crew[0];
  function choose(id: string) {
    desk.hold({ hasChosenBot: true });
    showBot(desk, id);
  }
  return (
    <main className="grid min-h-0 content-center justify-items-center gap-38 px-24 pb-40 text-center low:gap-20 low:pb-20">
      <Title
        size="team"
        lines={[
          'Hello. We are',
          <>
            your <em>team.</em>
          </>,
        ]}
      />
      <Crew crew={crew} chosen={isYours ? YOURS : shown?.id} onChoose={choose} />
      <div
        aria-live="polite"
        className="grid min-h-86 max-w-welcome-says content-start justify-items-center gap-8 text-welcome-say text-balance text-nav"
      >
        <p ref={words}>
          <b className="font-semibold text-text">{isYours ? 'Yours' : shown?.name}</b>
          {` ${isYours ? ABOUT_YOURS : shown ? introductionOf(shown) : ''}`}
        </p>
      </div>
      <div data-in="fade">
        <Button look="primary" size="big" isFirstStop onClick={() => void goTo(desk, 'setup')}>
          Look again <Arrow look="short" />
        </Button>
      </div>
    </main>
  );
}
