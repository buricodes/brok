import type { Mail } from '@shared/mailCard.ts';
import { CardButton } from '../shared/CardButton.tsx';
import { CardTitle } from '../shared/CardWords.tsx';
import { UndoClock } from '../shared/UndoClock.tsx';
import { bareAddresses } from './mailWords.ts';
import type { MailTools } from './useMail.ts';

const SHOWN_PARTS = 4;
const LONGEST_PART = 220;

export const MailWaiting = ({ mail, tools }: { mail: Mail; tools: MailTools }) => (
  <div className="flex flex-wrap items-center gap-x-22 gap-y-16 py-6">
    <Paper subject={mail.subject} body={mail.body} />
    <div className="min-w-200 flex-1">
      <CardTitle className="text-heading">{`Sending to ${bareAddresses(mail.to)}`}</CardTitle>
      <p className="m-0 text-text-soft">You have ten seconds to change your mind.</p>
      <UndoClock key={mail.sendAt} endsAt={mail.sendAt ?? 0} waitMs={mail.waitMs ?? 0} />
    </div>
    <CardButton onClick={tools.undo} disabled={tools.isBusy('undo')}>
      Undo
    </CardButton>
  </div>
);

const Paper = ({ subject, body }: Pick<Mail, 'subject' | 'body'>) => (
  <span
    aria-hidden="true"
    className="relative h-112 w-92 flex-none animate-paper overflow-hidden rounded-bar bg-white shadow-paper"
  >
    <div className="w-276 origin-top-left scale-[0.3333] px-28 py-26 text-body wrap-anywhere text-paper-ink">
      <b className="mb-10 block text-paste leading-22">{subject}</b>
      {body
        .split(/\n{2,}/)
        .slice(0, SHOWN_PARTS)
        .map((part, place) => (
          <p key={place} className="m-0 mb-9">
            {part.slice(0, LONGEST_PART)}
          </p>
        ))}
    </div>
  </span>
);
