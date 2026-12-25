import { memo } from 'react';
import { loginAskSchema, type LoginAsk } from '@shared/askCards.ts';
import { TeamFace } from '@/components/TeamFace.tsx';
import type { CardProps } from '../Card.tsx';
import { AskCard, AskFault, AskWords, CLOSED_TITLE, OPEN_TITLE } from '../AskCard.tsx';
import { LoginQuestion } from './LoginQuestion.tsx';
import { noteOf, titleOf } from './loginWords.ts';

export const LoginCard = memo(function LoginCard({ row, around }: CardProps) {
  const { bot, mainBot } = around;
  const { data: ask } = loginAskSchema.safeParse(row.b.message?.ask);
  if (!ask) return null;
  const { status, fault } = ask;
  const isClosed = status === 'no' || status === 'gone';
  const note = noteOf(ask, bot.name);
  return (
    <AskCard className="flex max-w-600 gap-12">
      <div className="size-32 flex-none">
        <TeamFace mate={bot} mainBot={mainBot} size={32} />
      </div>
      <div className="min-w-0 flex-1 pt-2">
        <h4 key={`title-${status}`} role="status" className={isClosed ? CLOSED_TITLE : OPEN_TITLE}>
          {titleOf(ask, bot.name)}
        </h4>
        {note && (
          <AskWords
            key={`note-${status}`}
            look={isClosed ? 'closed' : status === 'typing' ? 'busy' : 'plain'}
          >
            {note}
          </AskWords>
        )}
        {fault && status === 'ask' && <AskFault role="alert">{fault}</AskFault>}
        {!isClosed && ask.shot && <SitePicture ask={ask} botName={bot.name} />}
        {status === 'ask' && <LoginQuestion rowId={row.id} ask={ask} botName={bot.name} />}
      </div>
    </AskCard>
  );
});

const SitePicture = ({ ask, botName }: { ask: LoginAsk; botName: string }) => (
  <figure
    key={ask.shot}
    className="mx-0 mt-14 mb-0 max-w-520 animate-ask-picture overflow-hidden rounded-row shadow-site-picture"
  >
    <figcaption className="h-28 truncate bg-site-bar px-12 text-site-bar-size text-site-bar-ink">
      {ask.host}
    </figcaption>
    <img
      src={`/brok/app/file?path=${encodeURIComponent(ask.shot)}`}
      alt={`The page on ${botName}’s computer`}
      className={`block max-h-300 w-full object-cover object-top ${ask.status === 'typing' ? 'animate-signing-in' : ''}`}
    />
  </figure>
);
