import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import type { ReadyBot } from '@shared/botFile.ts';
import { cn } from '@/lib/cn.ts';
import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';
import { ShareScreen } from '../ShareScreen.tsx';
import { ChosenBot } from './ChosenBot.tsx';
import { ReadyList } from './ReadyList.tsx';
import { useReadyBots } from './useReadyBots.ts';

const KINDS = [
  { id: '', name: 'All' },
  { id: 'work', name: 'Work' },
  { id: 'home', name: 'Home' },
];
const FIRST = 'prep';
const NARROW = 712;
const KIND_BUTTON =
  'min-h-34 rounded-button px-10 transition-[color] duration-120 ease-[ease] hover:text-brightest';

interface ReadyPageProps {
  nameOf: (botId: string) => string | undefined;
  onTeamChanged: () => Promise<unknown>;
  onSayHello: (botId: string) => void;
  onPickFile: () => void;
  onSaid: (message: string) => void;
}

export function ReadyPage({ nameOf, onTeamChanged, onSayHello, onPickFile, onSaid }: ReadyPageProps) {
  const { list, ...ready } = useReadyBots(onTeamChanged, onSaid);
  const [kind, setKind] = useState('');
  const [chosenId, setChosenId] = useState(FIRST);
  const grid = useRef<HTMLDivElement>(null);
  const chosen = list?.find(({ id }) => id === chosenId);
  if (!list || !chosen) return <ShareScreen title="Ready made Bots" />;

  const ofKind = (wanted: string) => list.filter(bot => !wanted || bot.kind === wanted);
  function chooseKind(wanted: string) {
    const [first] = ofKind(wanted);
    setKind(wanted);
    if (first && !ofKind(wanted).includes(chosen as ReadyBot)) setChosenId(first.id);
  }
  function choose(id: string) {
    flushSync(() => setChosenId(id));
    if (grid.current && grid.current.clientWidth < NARROW)
      grid.current.lastElementChild?.scrollIntoView({
        block: 'nearest',
        behavior: prefersLessMotion() ? 'instant' : 'smooth',
      });
  }

  return (
    <ShareScreen
      title="Ready made Bots"
      note="Add one, change its name and face, and tell it what to do differently."
    >
      <div role="group" aria-label="Kind" className="mt-16 -ml-10 flex flex-wrap gap-2">
        {KINDS.map(({ id, name }) => (
          <button
            key={id}
            type="button"
            aria-pressed={kind === id}
            onClick={() => chooseKind(id)}
            className={cn(
              KIND_BUTTON,
              kind === id
                ? 'font-semibold text-brightest underline decoration-pink decoration-2 underline-offset-7'
                : 'font-medium text-dim',
            )}
          >
            {name}
          </button>
        ))}
        <button
          type="button"
          onClick={onPickFile}
          className={cn(KIND_BUTTON, 'ms-auto font-medium text-bright')}
        >
          Open a Bot file…
        </button>
      </div>
      <div
        ref={grid}
        className="mt-14 grid grid-cols-[minmax(0,1fr)] gap-24 broad:grid-cols-[minmax(0,1fr)_minmax(0,340px)] broad:gap-56"
      >
        <ReadyList bots={ofKind(kind)} chosenId={chosen.id} onChoose={choose} />
        <ChosenBot bot={chosen} ready={ready} nameOf={nameOf} onSayHello={onSayHello} />
      </div>
    </ShareScreen>
  );
}
