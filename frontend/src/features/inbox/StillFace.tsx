import type { InboxBots } from '@shared/inbox.ts';
import { Face } from '@/components/Face.tsx';

interface StillFaceProps {
  botId: string;
  team: InboxBots | undefined;
  size: number;
}

export function StillFace({ botId, team, size }: StillFaceProps) {
  const bot = team?.bots.find(({ id }) => id === botId);
  return (
    <Face
      isStill
      bot={{ id: botId, name: '', color: bot?.color ?? '', shape: bot?.shape ?? '' }}
      mainBot={bot ? (team?.main ?? '') : ''}
      size={size}
    />
  );
}
