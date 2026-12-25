import type { BotLook } from '@shared/usage.ts';
import { safeAddress } from '@/lib/safeAddress.ts';
import { Face } from './Face.tsx';

export type PicturedBot = BotLook & { avatarUrl?: string };

interface BotFaceProps {
  bot: PicturedBot;
  mainBot: string;
  size: number;
}

export function BotFace({ bot, mainBot, size }: BotFaceProps) {
  const picture = safeAddress(bot.avatarUrl);
  if (!picture) return <Face bot={bot} mainBot={mainBot} size={size} className="*:scale-114" />;
  return (
    <img src={picture} width={size} height={size} alt="" className="flex-none rounded-half object-cover" />
  );
}
