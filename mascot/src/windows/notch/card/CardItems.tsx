import { cn } from '@/lib/cn.ts';
import { Press } from '../parts/Button.tsx';
import { StepTick } from '../parts/StepRow.tsx';
import { doItem, tickItem } from './cardActions.ts';
import { ArrowIcon, CheckIcon } from './icons.tsx';
import type { ShownItem } from './types.ts';

interface ItemProps {
  item: ShownItem;
  place: number;
}

export const CardItems = ({ items }: { items: ShownItem[] }) => (
  <ul className="it">
    {items.map((item, place) => (
      <Item key={`${item.text} ${place}`} item={item} place={place} />
    ))}
  </ul>
);

function Item({ item, place }: ItemProps) {
  const { text, done, isSent, isNew } = item;
  return (
    <li className={cn(done && 'done', item.do && 'pick', isSent && 'sent', isNew && 'new')}>
      <Lead item={item} place={place} />
      <span className="itx">{text}</span>
      {item.do && (
        <Press className={cn('go', isSent && 'sent')} disabled={isSent} onPress={() => doItem(place)}>
          {isSent ? 'On it' : item.do.label}
          {!isSent && <ArrowIcon />}
        </Press>
      )}
    </li>
  );
}

function Lead({ item: { text, done, isSent, do: button }, place }: ItemProps) {
  if (done !== undefined)
    return (
      <Press
        className={cn('sd', done && 'on')}
        role="checkbox"
        aria-checked={done}
        aria-label={text}
        onPress={() => tickItem(place)}
      >
        <StepTick />
      </Press>
    );
  if (!button) return <span className="bl" />;
  return <span className={cn('num', isSent && 'on')}>{isSent ? <CheckIcon /> : place + 1}</span>;
}
