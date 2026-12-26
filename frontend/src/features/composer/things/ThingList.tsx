import { KeepChatAtEnd } from '@/components/KeepChatAtEnd.tsx';
import { isMention, type Thing } from '../composer.ts';
import type { Desk } from '../Desk.ts';
import { QuoteChip, SpotChip } from './Chips.tsx';
import { FileTile } from './FileTile.tsx';
import { MovableTile } from './MovableTile.tsx';

export function ThingList({ desk, things }: { desk: Desk; things: Thing[] }) {
  return (
    <KeepChatAtEnd within={40}>
      <div
        id="chips"
        className="flex max-h-164 flex-[0_0_100%] flex-wrap gap-8 overflow-y-auto overscroll-contain pb-4 empty:hidden"
      >
        {things
          .filter(thing => !isMention(thing))
          .map(thing => (
            <OneThing key={thing.id} thing={thing} desk={desk} />
          ))}
      </div>
    </KeepChatAtEnd>
  );
}

function OneThing({ thing, desk }: { thing: Thing; desk: Desk }) {
  const remove = () => desk.things.remove(thing.id);
  if ('quote' in thing) return <QuoteChip quote={thing.quote} onRemove={remove} />;
  if ('spot' in thing) return <SpotChip spot={thing.spot} onRemove={remove} />;
  if (isMention(thing)) return null;
  return (
    <MovableTile file={thing} things={desk.things}>
      <FileTile
        file={thing}
        onRemove={remove}
        onBroken={() => desk.things.markBroken(thing.id)}
        onPutBack={() => desk.putPasteBack(thing.id)}
      />
    </MovableTile>
  );
}
