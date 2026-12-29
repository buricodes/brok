import type { CSSProperties, ReactNode } from 'react';
import { BrokFace } from '../parts/BrokFace.tsx';
import { NotchFace } from '../parts/NotchFace.tsx';
import { nth } from '../parts/order.ts';
import { botOf } from '../state/bots.ts';
import { useNotch } from '../state/useNotch.ts';
import { columnsFor } from './sendLook.ts';

const LAST_STAGGERED = 8;

export function SendView() {
  const { send } = useNotch();
  switch (send?.mode) {
    case 'drop':
      return <DropTiles />;
    case 'sent':
      return (
        <Outcome
          face={<NotchFace bot={send.bot} size={36} mood="done" className="cheer" />}
          title={`${send.bot.name} has it`}
          about={send.busy ? 'It reads this when its current step ends' : 'The answer comes here'}
        />
      );
    case 'failed':
      return (
        <Outcome
          face={<BrokFace size={36} mood="stuck" />}
          title="That did not go through"
          about={send.text}
        />
      );
    default:
      return null;
  }
}

function DropTiles() {
  const { news, hotBot } = useNotch();
  const { bots } = news;
  return (
    <div className="give">
      <h2 className="in" style={nth(0)}>
        {hotBot ? `Give it to ${botOf(news, hotBot).name}` : 'Drop it on a Bot'}
      </h2>
      <div className="rw" style={{ '--n': columnsFor(bots.length) } as CSSProperties}>
        {bots.map((bot, place) => (
          <div
            key={bot.id}
            className={bot.id === hotBot ? 'in hot' : 'in'}
            data-give={bot.id}
            style={nth(Math.min(place, LAST_STAGGERED))}
          >
            <NotchFace bot={bot} size={46} mood={bot.id === hotBot ? 'done' : 'idle'} />
            <span>{bot.name}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

const Outcome = ({ face, title, about }: { face: ReactNode; title: string; about: string }) => (
  <div className="given" role="status">
    {face}
    <div className="in" style={nth(1)}>
      <b>{title}</b>
      <small>{about}</small>
    </div>
  </div>
);
