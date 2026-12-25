import type { RefObject } from 'react';
import type { Mail } from '@shared/mailCard.ts';
import { cn } from '@/lib/cn.ts';
import { CardButton } from '../shared/CardButton.tsx';
import { CardLink } from '../shared/CardLink.tsx';
import { Actions, Fault, SmallNote } from '../shared/CardWords.tsx';
import { MailFileChip } from './MailFileChip.tsx';
import { MailLines } from './MailLines.tsx';
import type { MailTools } from './useMail.ts';

interface MailEditorProps {
  mail: Mail;
  tools: MailTools;
  botName: string;
  isNew: boolean;
  toLine: RefObject<HTMLInputElement | null>;
}

export const MailEditor = ({ mail, tools, botName, isNew, toLine }: MailEditorProps) => (
  <div className={cn(isNew && 'mail-arriving')}>
    {mail.fault && <Fault>{mail.fault}</Fault>}
    <p className="m-0 mb-8">
      {`Here is the ${mail.ref ? 'reply' : 'email'}. Change anything you like, then send it.`}
    </p>
    <MailLines key={mail.rev} mail={tools} toLine={toLine} />
    <div className="-ms-1 flex flex-wrap items-center gap-x-18 gap-y-6 pt-4 pb-2">
      {mail.files.map(file => (
        <MailFileChip key={file.path} file={file} onRemove={() => tools.removeFile(file.path)} />
      ))}
      <CardLink onClick={tools.addFiles} className="-ms-8 hover:text-white">
        Add a file
      </CardLink>
    </div>
    <Actions>
      <CardButton look="primary" onClick={tools.send} disabled={tools.isBusy('send')}>
        Send
      </CardButton>
      <CardButton onClick={tools.keep} disabled={tools.isBusy('keep')}>
        Keep in Drafts
      </CardButton>
      <CardLink onClick={tools.ask} className="hover:text-white">{`Ask ${botName} to change it`}</CardLink>
    </Actions>
    <SmallNote className="mt-12">
      {`Goes out from ${mail.from}. Nothing is sent until you press Send.`}
    </SmallNote>
  </div>
);
