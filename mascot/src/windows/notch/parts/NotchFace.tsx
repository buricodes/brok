import { drawFace, lookOf } from '@shared/faces/index.ts';
import type { NotchBot } from '@shared/notch.ts';
import { Mascot } from '@/components/Mascot.tsx';
import { cn } from '@/lib/cn.ts';
import { canDrawMascots, type MascotMood } from '@/lib/mascots/index.ts';
import { useNotch } from '../state/useNotch.ts';

const ENDS = /<\/g><\/g><\/svg>$/;

const withBlinkingEyes = (face: string) =>
  face.replace('<g class="fe">', '<g class="fe"><g class="bl">').replace(ENDS, '</g></g></g></svg>');

interface NotchFaceProps {
  bot: NotchBot;
  size: number;
  mood?: MascotMood;
  className?: string;
}

export function NotchFace({ bot, size, mood = 'idle', className }: NotchFaceProps) {
  const { main } = useNotch().news;
  const box = { className: cn('face', className), style: { width: size, height: size } };
  if (!canDrawMascots())
    return (
      <span {...box} dangerouslySetInnerHTML={{ __html: withBlinkingEyes(drawFace(bot, main ?? '')) }} />
    );
  const wish = { ...lookOf(bot, main), key: `${bot.id} ${size}`, mood, lid: 1, isStill: false };
  return (
    <span {...box}>
      <Mascot wish={wish} />
    </span>
  );
}
