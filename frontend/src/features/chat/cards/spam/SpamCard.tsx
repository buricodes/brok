import { useState } from 'react';
import type { SpamFinds } from '@shared/foundMail.ts';
import { Icon } from '@/components/Icon.tsx';
import { allOf, inWords, startOfSentence } from '@/lib/fewInWords.ts';
import type { CardProps } from '../Card.tsx';
import type { ChatAround } from '../../chat.ts';
import { CardButton } from '../shared/CardButton.tsx';
import { CardLink } from '../shared/CardLink.tsx';
import { FoundFrame } from '../shared/FoundFrame.tsx';
import { useIsNew } from '../shared/useIsNew.ts';
import { RealMailRow } from './RealMailRow.tsx';
import { SpamLines } from './SpamLines.tsx';
import { useSpam, type SpamTools } from './useSpam.ts';

const SEEN_AFTER_MS = 3500;

export function SpamCard({ row, around }: CardProps) {
  const isNew = useIsNew(row.id, row.b.timestampMs, SEEN_AFTER_MS);
  const spam = row.b.message?.spam;
  if (!spam?.real.length) return null;
  return (
    <FoundFrame isNew={isNew}>
      <ShownSpam rowId={row.id} spam={spam} around={around} />
    </FoundFrame>
  );
}

function headline(real: number, total: number) {
  if (total === 1) return 'The only email in your spam is real.';
  if (real === total) return `${startOfSentence(allOf(real))} are real.`;
  return `${startOfSentence(inWords(real))} of the ${inWords(total)} ${real === 1 ? 'is' : 'are'} real.`;
}

interface ShownSpamProps {
  rowId: string;
  spam: SpamFinds;
  around: ChatAround;
}

function ShownSpam({ rowId, spam, around }: ShownSpamProps) {
  const [pointed, setPointed] = useState('');
  const tools = useSpam(rowId, around);
  const { lines, real, isLeft } = spam;
  return (
    <>
      <p className="m-0 text-heading leading-25">
        <b className="font-semibold">{headline(real.length, lines.length)}</b>{' '}
        <span className="text-dim">Each line is one email.</span>
      </p>
      <SpamLines lines={lines} real={real} pointed={pointed} onPoint={setPointed} />
      <ul className="m-0 list-none p-0" onPointerLeave={() => setPointed('')}>
        {real.map((mail, place) => (
          <RealMailRow
            key={mail.email}
            {...{ mail, place, isLeft }}
            isBusy={tools.isBusy('move')}
            onPoint={() => setPointed(mail.email)}
            onMove={wanted => tools.move([mail.email], wanted)}
          />
        ))}
      </ul>
      <div role="status" className="mt-12 flex min-h-34 flex-wrap items-center gap-8">
        <NextStep spam={spam} tools={tools} />
      </div>
    </>
  );
}

function NextStep({ spam: { real, isLeft, weekly }, tools }: { spam: SpamFinds; tools: SpamTools }) {
  const left = real.filter(({ place }) => place === 'spam').map(({ email }) => email);
  if (left.length && !isLeft)
    return (
      <>
        <CardButton look="primary" onClick={() => tools.move(left, 'inbox')} disabled={tools.isBusy('move')}>
          {left.length === 1 ? 'Move it to the inbox' : `Move ${allOf(left.length)}`}
        </CardButton>
        <CardButton onClick={tools.leave} disabled={tools.isBusy('leave')}>
          {left.length === 1 ? 'Leave it there' : 'Leave them there'}
        </CardButton>
      </>
    );
  if (!weekly)
    return (
      <>
        <span className="animate-lift-quick pe-6">Should I look every Monday?</span>
        <CardButton look="primary" onClick={() => tools.answer(true)} disabled={tools.isBusy('weekly')}>
          Yes, every Monday
        </CardButton>
        <CardLink onClick={() => tools.answer(false)} disabled={tools.isBusy('weekly')}>
          No
        </CardLink>
      </>
    );
  if (weekly === 'yes')
    return (
      <span className="flex animate-lift-quick items-center gap-8 text-pink-soft">
        <Icon name="tick" className="size-16 flex-none" />I look every Monday, and only write if I find
        something.
      </span>
    );
  return (
    weekly === 'no' && (
      <span className="animate-lift-quick text-dim">Fine, just ask me when you want it.</span>
    )
  );
}
