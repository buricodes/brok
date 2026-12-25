import { useMemo } from 'react';
import { cn } from '@/lib/cn.ts';
import { drawFace, type FaceOwner } from '@shared/faces/index.ts';

interface FaceProps {
  bot: FaceOwner & { id: string; name?: string };
  mainBot: string;
  size?: number;
  place?: string;
  isBusy?: boolean;
  lid?: number;
  isStill?: boolean;
  className?: string;
}

export function Face({ bot, mainBot, size, place = '', isBusy, lid, isStill, className }: FaceProps) {
  const face = drawFace(bot, mainBot);
  const drawing = useMemo(() => ({ __html: face }), [face]);
  return (
    <span
      aria-hidden="true"
      data-fk={isStill ? undefined : place + bot.id}
      data-busy={isBusy ? '1' : undefined}
      data-lid={lid}
      className={cn(
        !isStill && 'kf',
        'grid flex-none place-items-center *:block *:size-full *:overflow-visible',
        className,
      )}
      style={{ width: size ?? '100%', height: size ?? '100%' }}
      dangerouslySetInnerHTML={drawing}
    />
  );
}
