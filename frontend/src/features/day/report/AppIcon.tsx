import { useState } from 'react';
import { cn } from '@/lib/cn.ts';

const APP_ICON_WIDTH = 100;
const BOXES = {
  letter: 'overflow-hidden bg-raised-hover text-text-soft',
  site: 'overflow-hidden bg-site-back text-transparent',
  app: 'text-transparent',
};
const PICTURES = {
  letter: 'opacity-0',
  site: 'inset-7 size-16 rounded-mark',
  app: '-inset-2 size-34',
};

export function AppIcon({ name }: { name: string }) {
  const [kind, setKind] = useState<keyof typeof BOXES>('letter');
  const [isMissing, setIsMissing] = useState(false);
  return (
    <span
      aria-hidden="true"
      className={cn(
        'relative grid size-30 place-items-center rounded-button text-day-small font-semibold',
        BOXES[kind],
      )}
    >
      {name[0] ?? '?'}
      {!isMissing && (
        <img
          src={`/brok/day/icon?k=${encodeURIComponent(name)}`}
          alt=""
          loading="lazy"
          onLoad={event => setKind(event.currentTarget.naturalWidth >= APP_ICON_WIDTH ? 'app' : 'site')}
          onError={() => setIsMissing(true)}
          className={cn('absolute transition-opacity duration-200 ease-[ease]', PICTURES[kind])}
        />
      )}
    </span>
  );
}
