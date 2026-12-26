import { useLayoutEffect, useRef } from 'react';
import { cn } from '@/lib/cn.ts';
import type { LookKind } from '@/lib/windowActions.ts';
import { pictureAddress } from '@/lib/safeAddress.ts';
import { CloseButton } from '../CloseButton.tsx';

interface PictureViewerProps {
  src: string;
  kind: Exclude<LookKind, 'image'>;
  name: string;
  onClose: () => void;
}

const MEDIA = 'viewer-media max-w-[92vw] outline-1 -outline-offset-1 outline-picture';

export function PictureViewer({ src, kind, name, onClose }: PictureViewerProps) {
  const close = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => close.current?.focus({ focusVisible: false }), []);
  const address = pictureAddress(src);
  return (
    <figure
      role="dialog"
      aria-modal="true"
      aria-label={name || 'Picture'}
      className="viewer m-0 grid scale-none justify-items-center gap-12 transition-none"
    >
      {kind === 'video' ? (
        <video
          src={address}
          controls
          autoPlay
          playsInline
          className={cn(MEDIA, 'max-h-[84vh] rounded-row')}
        />
      ) : (
        <img
          src={address}
          alt={name}
          className={cn(
            MEDIA,
            'box-border max-h-[80vh] w-[min(1200px,86vw)] rounded-menu bg-page object-contain p-28',
          )}
        />
      )}
      <figcaption className="grid max-w-[80vw] justify-items-center gap-10 text-center text-detail leading-[inherit] wrap-anywhere text-text-soft">
        {name}
      </figcaption>
      <CloseButton cross="size-16" ref={close} onClick={onClose} className="fixed top-16 right-16" />
    </figure>
  );
}
