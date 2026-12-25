import { TeamFace } from '@/components/TeamFace.tsx';
import { cn } from '@/lib/cn.ts';
import type { SidebarBot } from './sidebar.ts';

const DOTS = {
  work: 'bg-pink-mid after:absolute after:inset-0 after:animate-halo after:rounded-half motion-reduce:after:animate-none',
  need: 'bg-amber',
  new: 'bg-blue',
};

interface RowFaceProps {
  bot: SidebarBot;
  mainBot: string;
  size?: number;
  className?: string;
}

export function RowFace({ bot, mainBot, size = 36, className }: RowFaceProps) {
  return (
    <div className={cn('relative flex-none', className)} style={{ width: size, height: size }}>
      <TeamFace mate={bot} mainBot={mainBot} size={size} isBusy={bot.state === 'work'} />
      {bot.state && (
        <span
          className={cn(
            'absolute -right-2 -bottom-2 z-1 size-12 rounded-half shadow-around',
            DOTS[bot.state],
          )}
        />
      )}
    </div>
  );
}
