import type { Mail } from '@shared/mailCard.ts';
import { CardButton } from '../shared/CardButton.tsx';
import { DoneIcon } from '../shared/CardIcons.tsx';
import { Actions, CardTitle } from '../shared/CardWords.tsx';
import { resultOf } from './mailWords.ts';
import type { MailTools } from './useMail.ts';

export function MailResult({ mail, tools }: { mail: Mail; tools: MailTools }) {
  const result = resultOf(mail);
  if (!result) return null;
  const [title, words] = result;
  const { status, subject } = mail;
  return (
    <div className="animate-lift">
      <CardTitle className="text-heading">
        {(status === 'sent' || status === 'kept') && (
          <DoneIcon size={15} className="flex-none text-card-tick" />
        )}
        {title}
      </CardTitle>
      <p className="m-0 wrap-anywhere text-text-soft">{words}</p>
      {subject && status !== 'keeping' && (
        <p title={subject} className="m-0 truncate text-small leading-22 text-text-quiet">
          {subject}
        </p>
      )}
      {status === 'unsure' && (
        <Actions>
          <CardButton onClick={tools.undo} disabled={tools.isBusy('undo')}>
            Open it again
          </CardButton>
        </Actions>
      )}
    </div>
  );
}
