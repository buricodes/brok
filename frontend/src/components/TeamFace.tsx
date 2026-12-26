import { cn } from '@/lib/cn.ts';
import { safeAddress } from '@/lib/safeAddress.ts';
import { BotFace, type PicturedBot } from './BotFace.tsx';
import { Face } from './Face.tsx';

export type TeamMate = PicturedBot & { members?: PicturedBot[] | null };

interface TeamFaceProps {
  mate: TeamMate;
  mainBot: string;
  size: number;
  isBusy?: boolean;
  isStill?: boolean;
}

export function TeamFace({ mate, mainBot, size, isBusy, isStill }: TeamFaceProps) {
  if (safeAddress(mate.avatarUrl)) return <BotFace bot={mate} mainBot={mainBot} size={size} />;
  if (mate.members) return <RoomFaces members={mate.members} mainBot={mainBot} />;
  return (
    <Face
      bot={mate}
      mainBot={mainBot}
      size={size}
      isBusy={isBusy}
      isStill={isStill}
      className="*:scale-114"
    />
  );
}

const PLACES = ['translate-y-1/10', 'translate-x-3/8 translate-y-7/20'];

function RoomFaces({ members, mainBot }: { members: PicturedBot[]; mainBot: string }) {
  if (!members.length)
    return (
      <svg viewBox="0 0 40 40" className="block size-full scale-114 fill-room-empty">
        <circle cx="20" cy="20" r="15" />
      </svg>
    );
  return (
    <div className="relative size-full scale-114">
      {members.map((member, index) => (
        <div key={member.id} className={cn('absolute inset-0 origin-top-left scale-62', PLACES[index])}>
          <Face bot={member} mainBot={mainBot} isStill />
        </div>
      ))}
    </div>
  );
}
