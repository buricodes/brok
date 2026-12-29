import { useMemo } from 'react';
import { cn } from '@/lib/cn.ts';
import { canDrawMascots, type MascotMood } from '@/lib/mascots/index.ts';
import { drawFace, lookOf, type FaceOwner } from '@shared/faces/index.ts';
import { Mascot } from './Mascot.tsx';

export interface FaceProps {
  bot: FaceOwner & { id: string; name?: string };
  mainBot: string;
  size?: number;
  place?: string;
  mood?: MascotMood;
  isBusy?: boolean;
  lid?: number;
  isStill?: boolean;
  className?: string;
}

const ASLEEP = 0.3;
const FLAT_LAYOUT = 'grid place-items-center *:block *:size-full *:overflow-visible';

function moodFrom(isBusy: boolean | undefined, lid: number): MascotMood {
  if (isBusy) return 'working';
  return lid <= ASLEEP ? 'asleep' : 'idle';
}

export function Face({ size, isStill, className, ...rest }: FaceProps) {
  const { bot, mainBot, place = '', mood, isBusy, lid = 1 } = rest;
  const is3d = canDrawMascots();
  const box = {
    'aria-hidden': true,
    'data-fk': isStill ? undefined : place + bot.id,
    className: cn(!isStill && 'kf', 'relative flex-none', is3d ? 'block' : FLAT_LAYOUT, className),
    style: { width: size ?? '100%', height: size ?? '100%' },
  };
  if (!is3d) return <FlatFace box={box} bot={bot} mainBot={mainBot} />;
  const wish = {
    ...lookOf(bot, mainBot),
    key: place + bot.id,
    mood: mood ?? moodFrom(isBusy, lid),
    ...{ lid: lid <= ASLEEP ? 1 : lid, isStill: !!isStill },
  };
  return (
    <span {...box}>
      <Mascot wish={wish} className="fb" />
    </span>
  );
}

type FlatFaceProps = Pick<FaceProps, 'bot' | 'mainBot'> & { box: React.HTMLAttributes<HTMLSpanElement> };

function FlatFace({ box, bot, mainBot }: FlatFaceProps) {
  const face = drawFace(bot, mainBot);
  const drawing = useMemo(() => ({ __html: face }), [face]);
  return <span {...box} dangerouslySetInnerHTML={drawing} />;
}
