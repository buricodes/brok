import { useLayoutEffect, useRef } from 'react';
import { BotFace, type PicturedBot } from '@/components/BotFace.tsx';
import { WordButton } from '@/components/WordButton.tsx';
import { pictureAddress } from '@/lib/safeAddress.ts';
import { CloseButton } from '../CloseButton.tsx';
import { keepTabInside } from '../keepTabInside.ts';
import { AskBar } from './AskBar.tsx';
import { Photo } from './Photo.tsx';
import { usePhotoTalk } from './usePhotoTalk.ts';

export interface PhotoViewerProps {
  src: string;
  name: string;
  bot: PicturedBot;
  mainBot: string;
  onClose: () => void;
  onMarkUp?: () => void;
  onSave?: () => void;
}

export function PhotoViewer({ src, name, bot, mainBot, onClose, onMarkUp, onSave }: PhotoViewerProps) {
  const close = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => close.current?.focus({ focusVisible: false }), []);
  const address = pictureAddress(src);
  const talk = usePhotoTalk(address);
  return (
    <section
      role="dialog"
      aria-modal="true"
      aria-label={name || 'Picture'}
      onKeyDown={event => event.key === 'Tab' && keepTabInside(event)}
      data-night=""
      className="photo-viewer fixed inset-0 grid gap-10 px-20 pb-24"
    >
      <header className="flex min-w-0 items-center gap-12 text-detail">
        <BotFace bot={bot} mainBot={mainBot} size={24} />
        <span className="min-w-0 flex-1 truncate" title={name}>
          {name}
        </span>
        {onMarkUp && <WordButton onClick={onMarkUp}>Mark it up</WordButton>}
        {onSave && <WordButton onClick={onSave}>Save</WordButton>}
        <CloseButton cross="size-14" ref={close} onClick={onClose} className="flex-none" />
      </header>
      <Photo address={address} name={name} talk={talk} />
      <footer className="flex justify-center">
        <AskBar talk={talk} botName={bot.name} />
      </footer>
    </section>
  );
}
