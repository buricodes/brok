import type { MouseEvent } from 'react';
import { cn } from '@/lib/cn.ts';
import { safeAddress } from '@/lib/safeAddress.ts';
import type { PicturedBot } from './BotFace.tsx';
import { Face } from './Face.tsx';

const STAGGER_MS = 45;

interface BotChoiceProps {
  bot: PicturedBot;
  mainBot: string;
  label: string;
  place: number;
  isAllowed: boolean;
  isLocked?: boolean;
  pictureShape?: string;
  onClick: (event: MouseEvent<HTMLButtonElement>) => void;
}

export function BotChoice(props: BotChoiceProps) {
  const { bot, mainBot, label, place, isAllowed, isLocked, pictureShape = 'rounded-row', onClick } = props;
  const picture = safeAddress(bot.avatarUrl);
  return (
    <button
      type="button"
      aria-pressed={isAllowed}
      aria-disabled={isLocked}
      aria-label={label}
      data-name={bot.name}
      onClick={isLocked ? undefined : onClick}
      style={{ animationDelay: `${place * STAGGER_MS}ms` }}
      className={cn(
        'group/bot relative grid h-44 w-42 animate-face-in place-items-center rounded-row p-0',
        'after:pointer-events-none after:absolute after:bottom-full after:left-1/2 after:z-3 after:max-w-180 after:truncate',
        'after:-translate-x-1/2 after:translate-y-3 after:rounded-mem after:bg-text after:px-8 after:py-4 after:opacity-0',
        'after:text-label after:font-strong after:text-page after:transition-[opacity,translate] after:duration-125 after:content-[attr(data-name)]',
        'hover:after:translate-y-0 hover:after:opacity-100 focus-visible:after:translate-y-0 focus-visible:after:opacity-100',
      )}
    >
      <span
        className={cn(
          'access-motion block size-32 [&_svg]:scale-114',
          isAllowed
            ? 'group-active/bot:scale-90'
            : 'scale-84 brightness-52 grayscale-100 group-hover/bot:scale-92 group-hover/bot:brightness-70 group-hover/bot:grayscale-20',
        )}
      >
        {picture ? (
          <img src={picture} alt="" className={cn('size-full object-cover', pictureShape)} />
        ) : (
          <Face bot={bot} mainBot={mainBot} size={32} />
        )}
      </span>
    </button>
  );
}
