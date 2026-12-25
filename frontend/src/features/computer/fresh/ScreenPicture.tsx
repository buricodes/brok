import { TeamFace, type TeamMate } from '@/components/TeamFace.tsx';
import { cn } from '@/lib/cn.ts';

interface ScreenPictureProps {
  bot: TeamMate;
  mainBot: string;
  pictures: { before: string; after: string };
  isStarting: boolean;
  isDone: boolean;
}

const PICTURE = 'absolute inset-0 size-full object-cover object-top-left';

export function ScreenPicture({ bot, mainBot, pictures, isStarting, isDone }: ScreenPictureProps) {
  const { before, after } = pictures;
  return (
    <div className="relative mx-auto aspect-1280/800 w-480 max-w-full overflow-hidden rounded-row bg-computer shadow-computer">
      {after && <img src={after} alt="" className={cn(PICTURE, 'animate-computer-now')} />}
      {before && (
        <img
          src={before}
          alt={`${bot.name}’s computer right now`}
          className={cn(
            PICTURE,
            'old-computer-motion animate-computer-was',
            isStarting && 'opacity-0 motion-safe:transform-[scale(0.94)] motion-safe:blur-computer',
          )}
        />
      )}
      {(isDone || !before) && (
        <span
          key={String(isDone)}
          className={cn(
            'absolute top-1/2 left-1/2 -translate-1/2',
            isDone && 'motion-safe:animate-computer-face',
          )}
        >
          <span className="block size-84">
            <TeamFace mate={bot} mainBot={mainBot} size={84} />
          </span>
        </span>
      )}
    </div>
  );
}
