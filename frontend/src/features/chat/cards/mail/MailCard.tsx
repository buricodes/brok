import { useRef } from 'react';
import type { Mail } from '@shared/mailCard.ts';
import type { CardProps } from '../Card.tsx';
import type { ChatAround } from '../../chat.ts';
import { CardFrame } from '../shared/CardFrame.tsx';
import { useIsNew } from '../shared/useIsNew.ts';
import { MailEditor } from './MailEditor.tsx';
import { MailResult } from './MailResult.tsx';
import { MailWaiting } from './MailWaiting.tsx';
import { useMail } from './useMail.ts';

const SEEN_AFTER_MS = 900;

export function MailCard({ row, around }: CardProps) {
  const isNew = useIsNew(row.id, row.b.timestampMs, SEEN_AFTER_MS);
  const mail = row.b.message?.mail;
  if (!mail) return null;
  return (
    <CardFrame around={around} isFaceNew={isNew}>
      <OneMail key={row.id} rowId={row.id} {...{ mail, around, isNew }} />
    </CardFrame>
  );
}

interface OneMailProps {
  rowId: string;
  mail: Mail;
  around: ChatAround;
  isNew: boolean;
}

function OneMail({ rowId, mail, around, isNew }: OneMailProps) {
  const toLine = useRef<HTMLInputElement>(null);
  const tools = useMail(rowId, mail, around, () => toLine.current?.focus());
  if (mail.status === 'edit')
    return <MailEditor mail={mail} tools={tools} botName={around.bot.name} isNew={isNew} toLine={toLine} />;
  if (mail.status === 'wait') return <MailWaiting key={mail.sendAt} mail={mail} tools={tools} />;
  return <MailResult key={mail.status} mail={mail} tools={tools} />;
}
