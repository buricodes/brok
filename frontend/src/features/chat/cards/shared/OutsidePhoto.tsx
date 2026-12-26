import { useState } from 'react';
import { cn } from '@/lib/cn.ts';
import { throughBrok } from '@/lib/outsidePicture.ts';

interface OutsidePhotoProps {
  address: string | undefined;
  name: string;
  isLarge?: boolean;
  className?: string;
}

export function OutsidePhoto({ address, name, isLarge, className }: OutsidePhotoProps) {
  const [missing, setMissing] = useState('');
  if (!address || missing === address)
    return isLarge ? null : (
      <span
        aria-hidden="true"
        className={cn('grid place-items-center bg-button font-semibold text-muted', className)}
      >
        {[...name][0]?.toLocaleUpperCase()}
      </span>
    );
  return (
    <img
      src={throughBrok(address)}
      alt={isLarge ? name : ''}
      draggable={false}
      onError={() => setMissing(address)}
      className={cn('block object-cover', className)}
    />
  );
}
