import { Face } from '@/components/Face.tsx';
import { cn } from '@/lib/cn.ts';
import { safeAddress } from '@/lib/safeAddress.ts';
import type { TeamBot } from '../team.ts';
import { useTasks } from '../TasksContext.ts';

interface TaskFaceProps {
  bot: TeamBot;
  size: number;
  place: string;
  isBusy?: boolean;
  lid?: number;
  className?: string;
}

export function TaskFace({ bot, size, place, isBusy, lid, className }: TaskFaceProps) {
  const { mainBot } = useTasks().team;
  const picture = safeAddress(bot.avatarUrl);
  return (
    <span
      data-face={bot.id}
      aria-hidden="true"
      style={{ width: size, height: size }}
      className={cn('tilt-motion block flex-none', className)}
    >
      {picture ? (
        <img src={picture} alt="" className="block size-full rounded-half object-cover" />
      ) : (
        <Face bot={bot} mainBot={mainBot} place={place} isBusy={isBusy} lid={lid} />
      )}
    </span>
  );
}
