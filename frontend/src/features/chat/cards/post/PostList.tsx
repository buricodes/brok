import { useEffect } from 'react';
import { callBrok } from '@/lib/api.ts';
import { doneSchema } from '@/lib/saving.ts';
import { useStore } from '@/lib/Store.ts';
import { CardButton } from '../shared/CardButton.tsx';
import { Actions } from '../shared/CardWords.tsx';
import { saveNow } from '../shared/lateSaves.ts';
import { usePresses } from '../shared/usePresses.ts';
import { saveNameOf, type PostPlace } from './PostDesk.ts';
import { listStateOf } from './postStates.ts';
import { isOldPost, numberWord } from './postWords.ts';
import { Suggestion } from './Suggestion.tsx';

const CLOSED_AFTER_MS = 340;
const ON_THEIR_WAY = ['wait', 'later', 'posting'];

export function PostList({ place }: { place: PostPlace }) {
  const { rowId, card } = place;
  const list = listStateOf(rowId, () => ({
    open: card.items.find(({ status }) => status === 'edit')?.id ?? '',
  }));
  const { open, closing } = useStore(list);

  useEffect(() => {
    if (!closing) return;
    const timer = setTimeout(() => list.show({ closing: '' }), CLOSED_AFTER_MS);
    return () => clearTimeout(timer);
  }, [closing, list]);

  return (
    <>
      <div className="mt-4">
        {card.items.map((item, number) => (
          <Suggestion
            key={item.id}
            item={item}
            number={number}
            place={place}
            isOpen={open === item.id}
            isClosing={closing === item.id}
            onToggle={() => list.show({ closing: open, open: open === item.id ? '' : item.id })}
          />
        ))}
      </div>
      <Actions>
        <AllOfThem place={place} onPosted={() => list.show({ open: '' })} />
      </Actions>
    </>
  );
}

function spreadWords(count: number) {
  if (count > 3) return `${Math.round(((count - 1) * 11) / 5) * 5} minutes`;
  return count === 3 ? 'half hour' : 'quarter of an hour';
}

function AllOfThem({ place, onPosted }: { place: PostPlace; onPosted: () => void }) {
  const { rowId, card, around } = place;
  const { press, isBusy } = usePresses(around.tools.note);
  const open = card.items.filter(({ status }) => status === 'edit');
  const ready = open.filter(item => !isOldPost(item)).length;
  const onTheirWay = card.items.filter(({ status }) => ON_THEIR_WAY.includes(status)).length;

  async function postAll() {
    await saveNow(open.map(item => saveNameOf(rowId, item)));
    await callBrok('x-all', { agentId: around.bot.id, id: rowId, path: '' }, doneSchema);
    onPosted();
  }

  if (ready > 1 && around.bot.mayPost)
    return (
      <>
        <CardButton look="primary" onClick={() => press('all', postAll)} disabled={isBusy('all')}>
          {`Post ${open.length < card.items.length ? 'the other' : 'all'} ${numberWord(ready).toLowerCase()}`}
        </CardButton>
        <span className="text-note leading-19 wrap-anywhere text-text-quiet">
          {`Spread over the next ${spreadWords(ready)}`}
        </span>
      </>
    );
  if (open.length || !onTheirWay) return null;
  return (
    <p role="status" className="m-0 text-note leading-19 wrap-anywhere text-text-quiet">
      {`${onTheirWay} on ${onTheirWay === 1 ? 'its' : 'their'} way. Open one to stop it.`}
    </p>
  );
}
