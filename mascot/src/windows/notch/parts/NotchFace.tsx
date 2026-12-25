import { drawFace } from '@shared/faces/index.ts';
import type { NotchBot } from '@shared/notch.ts';
import { cn } from '@/lib/cn.ts';
import { useNotch } from '../state/useNotch.ts';

const ENDS = /<\/g><\/g><\/svg>$/;

const withBlinkingEyes = (face: string) =>
  face.replace('<g class="fe">', '<g class="fe"><g class="bl">').replace(ENDS, '</g></g></g></svg>');

interface NotchFaceProps {
  bot: NotchBot;
  size: number;
  className?: string;
}

export function NotchFace({ bot, size, className }: NotchFaceProps) {
  const { main } = useNotch().news;
  const face = withBlinkingEyes(drawFace(bot, main ?? ''));
  return (
    <span
      className={cn('face', className)}
      style={{ width: size, height: size }}
      dangerouslySetInnerHTML={{ __html: face }}
    />
  );
}
