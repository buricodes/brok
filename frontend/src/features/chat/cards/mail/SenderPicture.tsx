import { useState } from 'react';
import { cn } from '@/lib/cn.ts';
import { domainOf, initialsOf } from './mailWords.ts';

const LOOKS = {
  chip: 'size-22 rounded-half text-day-micro',
  bar: 'size-38 rounded-half text-detail',
  row: 'size-42 rounded-row text-control',
};

interface SenderPictureProps {
  name: string;
  address: string;
  look: keyof typeof LOOKS;
}

export function SenderPicture({ name, address, look }: SenderPictureProps) {
  const [isFound, setIsFound] = useState(false);
  const site = domainOf(address);
  return (
    <span
      aria-hidden="true"
      className={cn(
        'relative grid flex-none place-items-center overflow-hidden bg-button font-semibold text-muted',
        LOOKS[look],
      )}
    >
      {!isFound && initialsOf(name || address)}
      {site && (
        <img
          key={site}
          src={`/brok/day/icon?k=${encodeURIComponent(site)}`}
          alt=""
          onLoad={() => setIsFound(true)}
          onError={() => setIsFound(false)}
          className={cn(
            'absolute inset-0 size-full bg-site-back object-contain p-4',
            !isFound && 'opacity-0',
          )}
        />
      )}
    </span>
  );
}
