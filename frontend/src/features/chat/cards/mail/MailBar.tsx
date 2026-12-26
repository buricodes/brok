import { useState } from 'react';
import type { Mail } from '@shared/mailCard.ts';
import { cn } from '@/lib/cn.ts';
import { useNow } from '@/lib/useNow.ts';
import { DoneIcon } from '../shared/CardIcons.tsx';
import { SmallNote } from '../shared/CardWords.tsx';
import { peopleIn, resultOf } from './mailWords.ts';
import { SenderPicture } from './SenderPicture.tsx';
import type { MailTools } from './useMail.ts';

const SECOND = 1000;
const TICK_MS = 200;

interface MailBarProps {
  mail: Mail;
  tools: MailTools;
  isFolding: boolean;
}

export function MailBar({ mail, tools, isFolding }: MailBarProps) {
  const { status, subject, to, refused } = mail;
  const { title, words, time } = resultOf(mail);
  const [person] = peopleIn(to);
  const isWaiting = status === 'wait';
  const isDone = status === 'sent' || status === 'kept';
  return (
    <>
      <div
        className={cn(
          'relative flex h-56 w-send-bar max-w-full items-center gap-12 overflow-hidden rounded-pill bg-raised ps-9 pe-8',
          isFolding && 'animate-send-bar',
        )}
      >
        {isWaiting && <Fill key={mail.sendAt} mail={mail} />}
        <SenderPicture key={to} look="bar" name={person?.name ?? ''} address={person?.address ?? ''} />
        <div className="relative min-w-0 flex-1">
          <h4 className="m-0 flex items-center gap-6 text-control leading-19 font-semibold">
            {isDone && <DoneIcon size={14} className="flex-none text-pink-soft" />}
            <span role="status" className="truncate">
              {title}
            </span>
            {isWaiting && <Countdown key={mail.sendAt} endsAt={mail.sendAt ?? 0} />}
          </h4>
          <p title={subject} className="m-0 truncate text-label leading-16 text-dim">
            {words ?? subject}
          </p>
        </div>
        {time && <small className="relative flex-none pe-10 text-label text-dim tabular-nums">{time}</small>}
        {isWaiting && <UndoButton onClick={tools.undo} isBusy={tools.isBusy('undo')} />}
      </div>
      {!!refused?.length && (
        <SmallNote className="mt-8">{`These addresses were refused: ${refused.join(', ')}.`}</SmallNote>
      )}
    </>
  );
}

function Fill({ mail: { sendAt = 0, waitMs = 0 } }: { mail: Mail }) {
  const [passed] = useState(() => Math.max(0, waitMs - Math.max(0, sendAt - Date.now())));
  return (
    <i
      data-clock=""
      className="absolute inset-0 origin-left animate-send-fill bg-send-bar"
      style={{ animationDuration: `${waitMs}ms`, animationDelay: `-${passed}ms` }}
    />
  );
}

function Countdown({ endsAt }: { endsAt: number }) {
  const left = Math.ceil((endsAt - useNow(TICK_MS)) / SECOND);
  return left > 0 && <span aria-hidden="true" className="-ms-2 flex-none tabular-nums">{`in ${left}`}</span>;
}

const UndoButton = ({ onClick, isBusy }: { onClick: () => void; isBusy: boolean }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={isBusy}
    className={cn(
      'press-motion relative h-38 flex-none rounded-pill bg-segment px-16 text-detail font-medium',
      'enabled:hover:bg-fill-strong enabled:active:scale-96 disabled:opacity-45',
    )}
  >
    Undo
  </button>
);
