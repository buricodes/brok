import { useRef, useState } from 'react';
import type { Mail } from '@shared/mailCard.ts';
import type { CardProps } from '../Card.tsx';
import type { ChatAround } from '../../chat.ts';
import { CardButton } from '../shared/CardButton.tsx';
import { Actions, CardTitle } from '../shared/CardWords.tsx';
import { FoundFrame } from '../shared/FoundFrame.tsx';
import { useIsNew } from '../shared/useIsNew.ts';
import { MailBar } from './MailBar.tsx';
import { MailEditor } from './MailEditor.tsx';
import { useMail } from './useMail.ts';

const SEEN_AFTER_MS = 900;

export function MailCard({ row, around }: CardProps) {
  const isNew = useIsNew(row.id, row.b.timestampMs, SEEN_AFTER_MS);
  const mail = row.b.message?.mail;
  if (!mail) return null;
  return (
    <FoundFrame>
      <OneMail key={row.id} rowId={row.id} {...{ mail, around, isNew }} />
    </FoundFrame>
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
  const tools = useMail(rowId, mail, around, toLine);
  const { status, fault, subject } = mail;
  const [wasOpen] = useState(status === 'edit');
  if (status === 'edit')
    return <MailEditor mail={mail} tools={tools} botName={around.bot.name} isNew={isNew} toLine={toLine} />;
  if (status !== 'unsure') return <MailBar mail={mail} tools={tools} isFolding={wasOpen} />;
  return (
    <div className="animate-lift">
      <CardTitle className="text-heading">Not sure it went out</CardTitle>
      <p className="m-0 wrap-anywhere text-text-soft">{fault}</p>
      <p title={subject} className="m-0 truncate text-small leading-22 text-text-quiet">
        {subject}
      </p>
      <Actions>
        <CardButton onClick={tools.undo} disabled={tools.isBusy('undo')}>
          Open it again
        </CardButton>
      </Actions>
    </div>
  );
}
