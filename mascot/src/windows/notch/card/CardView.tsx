import { cn } from '@/lib/cn.ts';
import { Button, IconButton, MainButton, Press } from '../parts/Button.tsx';
import { CloseIcon } from '../parts/icons.tsx';
import { nth } from '../parts/order.ts';
import { PanelHead } from '../parts/PanelHead.tsx';
import { clockOf } from '../parts/times.ts';
import { useNotch } from '../state/useNotch.ts';
import { copyCard, foldCard, pressAction, saveCard, talkAboutCard } from './cardActions.ts';
import { CardItems } from './CardItems.tsx';
import { CardBars, CardMetrics } from './CardNumbers.tsx';
import { CardTable } from './CardTable.tsx';
import { CheckIcon, CopyIcon, MicrophoneIcon, SaveIcon } from './icons.tsx';
import type { ShownCard } from './types.ts';

function aboutCard({ items = [], at }: ShownCard) {
  const ticks = items.filter(({ done }) => done !== undefined);
  const when = `from ${clockOf(at, at)}`;
  if (ticks.length) return `${ticks.filter(({ done }) => done).length} of ${ticks.length} done · ${when}`;
  return items.some(item => item.do) ? `${items.length} to pick from · ${when}` : when;
}

export function CardView() {
  const { card } = useNotch();
  if (!card) return null;
  const { title, takeaway, text, metrics, items, bars, unit, table, order, actions } = card;
  return (
    <>
      <PanelHead title="Brok">
        <IconButton title="Close" aria-label="Close card" onPress={foldCard}>
          <CloseIcon />
        </IconButton>
      </PanelHead>
      <div className="body in px-20 pt-6 pb-16" style={nth(0)} onClick={event => event.stopPropagation()}>
        <div className="cardbox">
          <div className="chd">
            <div className="ct">{title}</div>
            <div className="cm">{aboutCard(card)}</div>
          </div>
          <div className="cb">
            {takeaway && <div className="tk">{takeaway}</div>}
            {metrics && <CardMetrics metrics={metrics} />}
            {text && <div className="tx">{text}</div>}
            {items && <CardItems items={items} />}
            {bars && <CardBars bars={bars} unit={unit} />}
            {table && <CardTable table={table} order={order} />}
          </div>
          {actions && actions.length > 0 && <Actions card={card} actions={actions} />}
          <CardFoot card={card} />
        </div>
      </div>
    </>
  );
}

function Actions({ card, actions }: { card: ShownCard; actions: NonNullable<ShownCard['actions']> }) {
  return (
    <div className="cf acts">
      {actions.map(({ label }, place) => {
        const Kind = place ? Button : MainButton;
        return (
          <Kind key={label} disabled={card.sentAction !== undefined} onPress={() => pressAction(place)}>
            {card.sentAction === place ? 'Sent' : label}
          </Kind>
        );
      })}
    </div>
  );
}

function CardFoot({ card }: { card: ShownCard }) {
  const isCopied = card.kept === 'copy';
  const isSaved = card.kept === 'save';
  const saveWords = card.table ? 'Download as CSV' : 'Download';
  return (
    <div className="cf">
      <Press className="ask" onPress={talkAboutCard}>
        <MicrophoneIcon />
        Ask Brok to change this
      </Press>
      <span className="keep">
        <Press
          className={cn('ib', isCopied && 'ok')}
          title={isCopied ? 'Copied' : 'Copy as text'}
          aria-label="Copy as text"
          onPress={() => copyCard(card)}
        >
          {isCopied ? <CheckIcon /> : <CopyIcon />}
        </Press>
        <Press
          className={cn('ib', isSaved && 'ok')}
          title={isSaved ? 'Saved to Downloads' : saveWords}
          aria-label="Download"
          onPress={() => saveCard(card)}
        >
          {isSaved ? <CheckIcon /> : <SaveIcon />}
        </Press>
      </span>
    </div>
  );
}
