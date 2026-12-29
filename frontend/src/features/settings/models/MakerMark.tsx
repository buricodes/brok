import { cn } from '@/lib/cn.ts';
import { makerLogo } from '@/lib/logos/makers.ts';

interface MakerMarkProps {
  name: string;
  size: number;
  isOff?: boolean;
}

export function MakerMark({ name, size, isOff }: MakerMarkProps) {
  const picture = makerLogo(name);
  const look = cn('flex-none', isOff && 'opacity-45');
  if (picture) return <img src={picture} width={size} height={size} alt="" className={look} />;
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size }}
      className={cn('grid place-items-center text-label leading-none font-mark', look)}
    >
      {name[0]}
    </span>
  );
}
