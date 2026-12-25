import { useEffect, useState, type MouseEvent, type Ref } from 'react';
import type { AppAsk, AskedApp } from '@shared/askCards.ts';
import { AppMark, type MarkState } from '@/components/AppMark.tsx';
import { BotChoice } from '@/components/BotChoice.tsx';
import { SoftButton } from '@/components/SoftButton.tsx';
import { cn } from '@/lib/cn.ts';
import { hop } from '@/lib/hop.ts';
import type { ChatAround } from '../../chat.ts';
import { APP_CLOSED_TITLE, AskButtons, AskCard, AskFault, AskWords, OPEN_TITLE } from '../AskCard.tsx';
import { CarefulButton } from '../CarefulButton.tsx';
import type { AppReply } from './AppCard.tsx';
import { noteOf, teamWithoutRooms, titleOf } from './appWords.ts';
import { ConnectedTick } from './ConnectedTick.tsx';

const ARRIVED_MS = 1500;

interface AppQuestionProps {
  ref: Ref<HTMLDivElement>;
  ask: AppAsk;
  around: ChatAround;
  onReply: (reply: AppReply) => void;
}

function useArrival(status: AppAsk['status']) {
  const [first] = useState(status);
  const [isOver, setIsOver] = useState(false);
  const hasArrived = status === 'in' && first !== 'in';
  useEffect(() => {
    if (!hasArrived) return;
    const timer = setTimeout(() => setIsOver(true), ARRIVED_MS);
    return () => clearTimeout(timer);
  }, [hasArrived]);
  return { hasArrived, isArriving: hasArrived && !isOver };
}

export function AppQuestion({ ref, ask, around, onReply }: AppQuestionProps) {
  const { status, app, fault } = ask;
  const { hasArrived, isArriving } = useArrival(status);
  const isClosed = status === 'no' || status === 'gone';
  const note = noteOf(ask, around);
  const press = (act: string) => () => onReply({ act, app: '' });
  return (
    <AskCard ref={ref} role="status" className={cn('flex max-w-560 gap-16', isClosed && 'items-center')}>
      {app && <AskedAppMark app={app} status={status} isArriving={isArriving} />}
      <div className="min-w-0 flex-1 pt-2">
        <h4 key={`title-${status}`} className={isClosed ? APP_CLOSED_TITLE : OPEN_TITLE}>
          {titleOf(ask, around.bot.name)}
          {status === 'in' && <ConnectedTick hasArrived={hasArrived} />}
        </h4>
        {note && (
          <AskWords key={`note-${status}`} look={isClosed ? 'closed' : status === 'wait' ? 'busy' : 'plain'}>
            {note}
          </AskWords>
        )}
        {fault && status === 'ask' && <AskFault role="alert">{fault}</AskFault>}
        {status === 'ask' && app && <WhoGetsIn ask={ask} app={app} around={around} onReply={onReply} />}
        {status === 'ask' && (
          <AskButtons key="ask">
            <CarefulButton look="primary" onClick={press('connect')}>
              {connectWords(app, fault, around.bot.name)}
            </CarefulButton>
            {ask.picked && <SoftButton onClick={press('back')}>Pick another</SoftButton>}
            <SoftButton onClick={press('no')}>Not now</SoftButton>
          </AskButtons>
        )}
        {status === 'wait' && (
          <AskButtons key="wait">
            <SoftButton onClick={press('reopen')}>Open it again</SoftButton>
            <SoftButton onClick={press('cancel')}>Cancel</SoftButton>
          </AskButtons>
        )}
      </div>
    </AskCard>
  );
}

function connectWords(app: AppAsk['app'], fault: string, botName: string) {
  if (app?.has) return `Let ${botName} in`;
  return fault ? 'Try again' : `Connect ${app?.name || 'an app'}`;
}

interface AskedAppMarkProps {
  app: AskedApp;
  status: AppAsk['status'];
  isArriving: boolean;
}

function AskedAppMark({ app, status, isArriving }: AskedAppMarkProps) {
  const isClosed = status === 'no' || status === 'gone';
  const looks: Partial<Record<AppAsk['status'], MarkState>> = { wait: 'waiting', no: 'out', gone: 'out' };
  return (
    <AppMark
      kind={app.id.split('~')[0] ?? app.id}
      name={app.name}
      size={38}
      state={isArriving ? 'arrived' : looks[status]}
      className={cn('aspect-square self-start', isClosed ? 'w-28' : 'w-54')}
      logoClassName={cn('app-logo-motion', isClosed && 'scale-60', status === 'ask' && 'animate-hello')}
    />
  );
}

interface WhoGetsInProps extends Pick<AppQuestionProps, 'ask' | 'around' | 'onReply'> {
  app: AskedApp;
}

function WhoGetsIn({ ask, app, around, onReply }: WhoGetsInProps) {
  const { bots } = ask;
  function toggle(id: string, { currentTarget }: MouseEvent) {
    hop(currentTarget.firstElementChild);
    onReply({ act: 'bots', bots: bots.includes(id) ? bots.filter(other => other !== id) : [...bots, id] });
  }
  return (
    <div className="mt-12 flex animate-ask-access items-baseline gap-12">
      <span className="flex-none text-tail-left text-dim">Who gets in</span>
      <div role="group" aria-label={`Who may use ${app.name}`} className="flex min-w-0 flex-1 flex-wrap">
        {teamWithoutRooms(around).map((mate, place) => (
          <BotChoice
            key={mate.id}
            bot={mate}
            mainBot={around.mainBot}
            label={`${mate.name} may use ${app.name}`}
            place={place}
            isAllowed={bots.includes(mate.id)}
            isLocked={mate.id === around.bot.id}
            pictureShape="rounded-half"
            onClick={event => toggle(mate.id, event)}
          />
        ))}
      </div>
    </div>
  );
}
