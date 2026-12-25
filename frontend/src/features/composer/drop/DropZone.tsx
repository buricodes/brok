import { useState } from 'react';
import { TeamFace, type TeamMate } from '@/components/TeamFace.tsx';
import { cn } from '@/lib/cn.ts';
import type { Desk } from '../Desk.ts';
import { useDrop } from './useDrop.ts';

interface DropZoneProps {
  desk: Desk;
  bot: TeamMate;
  mainBot: string;
}

export function DropZone({ desk, bot, mainBot }: DropZoneProps) {
  const isOver = useDrop(desk);
  const [wasOver, setWasOver] = useState(false);
  if (isOver && !wasOver) setWasOver(true);
  return (
    <div
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute inset-0 z-35 grid place-items-center bg-page-drop text-center backdrop-blur-ask after:absolute after:inset-12 after:rounded-[20px] after:border-[1.5px] after:border-solid after:border-fill-strong after:content-['']",
        isOver ? 'drop-open-motion' : 'drop-motion invisible opacity-0',
      )}
    >
      {wasOver && (
        <div
          className={cn(
            'transition-[scale] duration-200 ease-out motion-reduce:scale-none motion-reduce:transition-none',
            !isOver && 'scale-97',
          )}
        >
          <div className="mx-auto mb-16 size-72">
            <TeamFace mate={bot} mainBot={mainBot} size={72} />
          </div>
          <b className="block text-heading font-semibold">{`Drop to give to ${bot.name || 'Brok'}`}</b>
          <span className="text-control leading-22 text-text-soft">Files, pictures or whole folders</span>
        </div>
      )}
    </div>
  );
}
