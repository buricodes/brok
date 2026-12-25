import { useId, useState, type ReactNode, type Ref, type RefObject } from 'react';
import type { MailWords } from '@shared/mailCard.ts';
import { cn } from '@/lib/cn.ts';
import { CardLink } from '../shared/CardLink.tsx';
import type { MailTools } from './useMail.ts';

const BARE = 'w-full min-w-0 border-0 bg-transparent p-0 text-text outline-none';

interface MailLinesProps {
  mail: MailTools;
  toLine: RefObject<HTMLInputElement | null>;
}

export function MailLines({ mail, toLine }: MailLinesProps) {
  const [isCopyLineNew, setIsCopyLineNew] = useState(false);
  const bodyId = useId();
  const { words, write, hasCopyLine } = mail;
  function addCopyLine() {
    setIsCopyLineNew(true);
    mail.showCopyLine();
  }
  return (
    <div>
      <MailLine name="to" label="To" mail={mail} ref={toLine}>
        {!hasCopyLine && (
          <CardLink aria-label="Add people in copy" onClick={addCopyLine} className="hover:text-white">
            Cc
          </CardLink>
        )}
      </MailLine>
      {hasCopyLine && <MailLine name="cc" label="Cc" mail={mail} isFocused={isCopyLineNew} />}
      <MailLine name="subject" label="Subject" mail={mail} />
      <label className="unseen" htmlFor={bodyId}>
        Message
      </label>
      <textarea
        id={bodyId}
        value={words.body}
        onChange={event => write('body', event.target.value)}
        className={cn(
          BARE,
          'block field-sizing-content max-h-mail min-h-132 resize-none overscroll-contain py-14',
        )}
      />
    </div>
  );
}

interface MailLineProps {
  name: Exclude<keyof MailWords, 'body'>;
  label: string;
  mail: MailTools;
  isFocused?: boolean;
  ref?: Ref<HTMLInputElement>;
  children?: ReactNode;
}

function MailLine({ name, label, mail, isFocused, ref, children }: MailLineProps) {
  const id = useId();
  const isSubject = name === 'subject';
  return (
    <div className="mail-line-motion grid min-h-42 grid-cols-mail-line items-center gap-10 border-0 border-b border-solid border-card-line focus-within:border-pink-mid">
      <label htmlFor={id} className="text-note leading-22 text-axis">
        {label}
      </label>
      <input
        id={id}
        ref={ref}
        value={mail.words[name]}
        onChange={event => mail.write(name, event.target.value)}
        autoComplete="off"
        spellCheck={isSubject}
        autoFocus={isFocused}
        className={cn(BARE, 'h-40 text-ellipsis', isSubject && 'font-semibold')}
      />
      {children}
    </div>
  );
}
