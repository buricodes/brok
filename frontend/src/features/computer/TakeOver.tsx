import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { computerViewSchema } from '@shared/botComputer.ts';
import { SoftButton } from '@/components/SoftButton.tsx';
import { TeamFace, type TeamMate } from '@/components/TeamFace.tsx';
import { callBrok } from '@/lib/api.ts';
import { cn } from '@/lib/cn.ts';
import { computerAddress } from '@/lib/computerAddress.ts';
import { doneSchema, wordsOf } from '@/lib/saving.ts';

const SHRINKS = 'flex-initial! items-center-safe!';
const HOLD_MS = 45_000;

export interface TakeOverNews {
  isOpen: boolean;
  bot: TeamMate;
  mainBot: string;
  isWorking: boolean;
  handOff: string | null;
}

interface TakeOverProps {
  news: TakeOverNews;
  onEnd: () => Promise<void>;
  onProblem: (problem: string) => void;
}

export function TakeOver({ news, onEnd, onProblem }: TakeOverProps) {
  const { isOpen, bot, mainBot, isWorking, handOff } = news;
  const tell = (problem: unknown) => onProblem(wordsOf(problem));
  const isBusy = isWorking && handOff === null;
  return (
    <div
      role="dialog"
      data-night=""
      aria-modal="true"
      aria-label="Bot computer"
      className={cn('fixed inset-0 z-40 flex-col bg-black', isOpen ? 'computer-open' : 'computer-closed')}
    >
      <div className="window-handle flex h-56 flex-none items-center gap-10 border-b border-line bg-side pr-14 pl-88">
        <span className="size-24 flex-none">
          <TeamFace mate={bot} mainBot={mainBot} size={24} />
        </span>
        <b className="truncate text-control leading-22 font-semibold">{`You're using ${bot.name}'s computer`}</b>
        <span className="min-w-0 flex-1 truncate text-detail leading-22 text-text-quiet">
          {handOff ?? (isBusy ? `${bot.name} is still working and may move things too.` : '')}
        </span>
        <span className="flex gap-8">
          {isBusy && (
            <SoftButton
              className={SHRINKS}
              onClick={() => void callBrok('interrupt', { agentId: bot.id }, doneSchema).catch(tell)}
            >
              {`Stop ${bot.name}`}
            </SoftButton>
          )}
          <SoftButton look="primary" className={SHRINKS} onClick={() => void onEnd().catch(tell)}>
            {handOff === null ? 'Hand back' : "I'm done"}
          </SoftButton>
        </span>
      </div>
      <div className={cn('relative min-h-0 flex-1', isOpen ? 'screen-open' : 'screen-closed')}>
        <LiveScreen key={bot.id} bot={bot} isOpen={isOpen} />
      </div>
    </div>
  );
}

function LiveScreen({ bot, isOpen }: { bot: TeamMate; isOpen: boolean }) {
  const [screen, setScreen] = useState({ address: '', words: 'Waking up…' });
  const frame = useRef<HTMLIFrameElement>(null);
  const agentId = bot.id;

  const show = useEffectEvent((address: string) =>
    setScreen({ address, words: address ? '' : noComputerWords(bot.name) }),
  );
  useEffect(() => {
    let isGone = false;
    callBrok('box', { agentId, wake: true }, computerViewSchema).then(
      ({ vncUrl }) => !isGone && show(computerAddress(vncUrl)),
      (problem: unknown) => !isGone && setScreen({ address: '', words: wordsOf(problem) }),
    );
    return () => void (isGone = true);
  }, [agentId]);
  useEffect(() => {
    if (!isOpen) return;
    const holdAwake = () => void callBrok('box-hold', { agentId }, doneSchema).catch(() => undefined);
    holdAwake();
    const timer = setInterval(holdAwake, HOLD_MS);
    return () => clearInterval(timer);
  }, [agentId, isOpen]);
  useEffect(() => frame.current?.focus(), [screen.address]);

  if (!screen.address)
    return (
      <div className="absolute inset-0 grid place-items-center text-detail leading-22 text-text-faint">
        <span>{screen.words}</span>
      </div>
    );
  return (
    <iframe
      ref={frame}
      title={`${bot.name}'s computer`}
      src={screen.address}
      allow="clipboard-read; clipboard-write"
      onLoad={() => frame.current?.focus()}
      className="absolute inset-0 size-full border-0 bg-black"
    />
  );
}

const noComputerWords = (name: string) =>
  `${name} works directly on your computer. Start Docker Desktop to give each Bot its own computer.`;
