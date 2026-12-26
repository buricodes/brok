import type { CSSProperties } from 'react';
import type { MailPlace, RealMail } from '@shared/foundMail.ts';
import { Icon } from '@/components/Icon.tsx';
import { cn } from '@/lib/cn.ts';
import { SenderPicture } from '../mail/SenderPicture.tsx';
import { CardButton } from '../shared/CardButton.tsx';
import { CardLink } from '../shared/CardLink.tsx';

const DAY_MS = 86_400_000;

function dayInWords(at: number) {
  const day = new Date(at).toDateString();
  if (day === new Date().toDateString()) return 'today';
  if (day === new Date(Date.now() - DAY_MS).toDateString()) return 'yesterday';
  return new Date(at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
}

interface RealMailRowProps {
  mail: RealMail;
  place: number;
  isLeft?: boolean;
  isBusy: boolean;
  onPoint: () => void;
  onMove: (place: MailPlace) => void;
}

export function RealMailRow({ mail, place, isLeft, isBusy, onPoint, onMove }: RealMailRowProps) {
  const { sender, address, subject, at, why } = mail;
  return (
    <li
      onPointerEnter={onPoint}
      style={{ '--place': place } as CSSProperties}
      className={cn(
        'flex min-h-66 group-data-new/found:animate-real-row flex-wrap items-center gap-x-13 gap-y-6 py-10',
        place > 0 && 'border-0 border-t border-solid border-rule',
      )}
    >
      <SenderPicture look="row" name={sender} address={address} />
      <span className="min-w-200 flex-1">
        <b className="block font-semibold wrap-anywhere">{subject || 'No subject'}</b>
        <small title={address} className="block text-detail leading-19 wrap-anywhere text-dim">
          {`${sender}, ${dayInWords(at)}. ${why}`}
        </small>
      </span>
      {mail.place === 'inbox' && (
        <span className="flex animate-lift-quick items-center gap-6">
          <Icon name="tick" className="size-16 text-pink-soft" />
          In your inbox
          <CardLink onClick={() => onMove('spam')} disabled={isBusy}>
            Undo
          </CardLink>
        </span>
      )}
      {mail.place === 'spam' && !isLeft && (
        <CardButton onClick={() => onMove('inbox')} disabled={isBusy}>
          Move to inbox
        </CardButton>
      )}
    </li>
  );
}
