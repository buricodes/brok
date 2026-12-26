import { useState, type RefObject } from 'react';
import type { Mail, Tone } from '@shared/mailCard.ts';
import { cn } from '@/lib/cn.ts';
import { CardButton } from '../shared/CardButton.tsx';
import { CardLink } from '../shared/CardLink.tsx';
import { ArrivingText } from '../shared/ArrivingText.tsx';
import { Fault } from '../shared/CardWords.tsx';
import { MailFileChip } from './MailFileChip.tsx';
import { MailHead } from './MailHead.tsx';
import type { MailTools } from './useMail.ts';

const TONES: [Tone, string][] = [
  ['shorter', 'Shorter'],
  ['warmer', 'Warmer'],
  ['formal', 'More formal'],
];
const BARE = 'm-0 block w-full resize-none border-0 bg-transparent p-0 outline-none placeholder:text-dim';

interface MailEditorProps {
  mail: Mail;
  tools: MailTools;
  botName: string;
  isNew: boolean;
  toLine: RefObject<HTMLInputElement | null>;
}

export function MailEditor({ mail, tools, botName, isNew, toLine }: MailEditorProps) {
  const { words, write, isLocked } = tools;
  return (
    <div className={cn(isNew && 'mail-arriving')}>
      <div className="max-w-letter">
        {mail.fault && <Fault>{mail.fault}</Fault>}
        <MailHead from={mail.from} tools={tools} toLine={toLine} />
        <textarea
          aria-label="Subject"
          rows={1}
          value={words.subject}
          readOnly={isLocked}
          onChange={event => write('subject', event.target.value.replace(/\n/g, ' '))}
          placeholder="Subject"
          className={cn(
            BARE,
            'mt-14 mb-10 field-sizing-content text-mail-subject font-semibold tracking-title wrap-anywhere text-text',
          )}
        />
        <ArrivingText
          text={words.body}
          look="text-mail text-text"
          boxLook="max-h-mail min-h-50 placeholder:text-dim"
          isNew={isNew}
          isWaiting={tools.isBusy('tone')}
          isLocked={isLocked}
          onWrite={text => write('body', text)}
        />
        <Signature text={words.signature} isLocked={isLocked} onWrite={text => write('signature', text)} />
        {!!mail.files.length && (
          <div className="flex flex-wrap items-center gap-x-18 gap-y-6 pt-14">
            {mail.files.map(file => (
              <MailFileChip key={file.path} file={file} onRemove={() => tools.removeFile(file.path)} />
            ))}
          </div>
        )}
      </div>
      <MailActions mail={mail} tools={tools} botName={botName} />
    </div>
  );
}

type MailActionsProps = Pick<MailEditorProps, 'mail' | 'tools' | 'botName'>;

function MailActions({ mail, tools, botName }: MailActionsProps) {
  const { isLocked, isBusy } = tools;
  return (
    <div className="mt-18 flex flex-wrap items-center gap-8">
      <Tones mail={mail} tools={tools} isOff={isLocked || !tools.words.body.trim()} />
      <CardLink aria-label={`Ask ${botName} to change it`} title={`Ask ${botName}`} onClick={tools.ask}>
        Something else
      </CardLink>
      <span className="ms-auto flex flex-wrap items-center gap-8">
        <CardLink onClick={tools.addFiles}>Add a file</CardLink>
        <CardButton onClick={tools.keep} disabled={isLocked || isBusy('keep')}>
          Keep in Drafts
        </CardButton>
        <CardButton look="primary" onClick={tools.send} disabled={isLocked || isBusy('send')}>
          Send
        </CardButton>
      </span>
    </div>
  );
}

interface SignatureProps {
  text: string;
  isLocked: boolean;
  onWrite: (text: string) => void;
}

function Signature({ text, isLocked, onWrite }: SignatureProps) {
  const [isOpen, setIsOpen] = useState(false);
  if (!text && !isOpen)
    return (
      <CardLink onClick={() => setIsOpen(true)} className="-ms-8 text-dim">
        Add a signature
      </CardLink>
    );
  return (
    <textarea
      aria-label="Signature"
      rows={1}
      value={text}
      autoFocus={isOpen}
      readOnly={isLocked}
      onFocus={() => setIsOpen(true)}
      onChange={event => onWrite(event.target.value)}
      onBlur={() => setIsOpen(false)}
      placeholder="Your name"
      className={cn(
        BARE,
        'mt-10 field-sizing-content text-control leading-20 wrap-anywhere text-dim focus:text-text',
      )}
    />
  );
}

function Tones({ mail, tools, isOff }: { mail: Mail; tools: MailTools; isOff: boolean }) {
  const chosen = tools.isBusy('tone') ? tools.tone : mail.tone;
  return TONES.map(([tone, label]) => (
    <button
      key={tone}
      type="button"
      aria-pressed={tone === chosen}
      disabled={isOff}
      onClick={() => tools.changeTone(tone === mail.tone ? null : tone)}
      className={cn(
        'tone-motion h-30 rounded-pill px-12 text-detail enabled:active:scale-96',
        tone === chosen
          ? 'bg-pink-soft font-semibold text-tone-ink'
          : 'text-muted shadow-tone enabled:hover:text-brightest disabled:opacity-45',
      )}
    >
      {label}
    </button>
  ));
}
