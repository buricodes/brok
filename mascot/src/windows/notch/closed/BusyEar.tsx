import { CardEar } from '../card/CardEar.tsx';
import { DoneSign, Dot, Spinner } from '../parts/signs.tsx';
import { useNotch } from '../state/useNotch.ts';
import { countBusy, flashNow } from './closedLook.ts';
import { PeekEar } from './PeekEar.tsx';

export function BusyEar() {
  const state = useNotch();
  const { pending, card, news } = state;
  const flash = flashNow(state);
  if (pending.length)
    return (
      <PeekEar about="needs" className="ear gap-6 text-11 text-amber">
        <Dot color="#FFB224" />
        {pending.length}
      </PeekEar>
    );
  if (flash)
    return (
      <span className="ear gap-6 text-11">
        <DoneSign size={14} />
        <span className="wd text-bright">{flash}</span>
      </span>
    );
  if (card) return <CardEar />;
  return (
    <span className="ear num gap-6 text-11 text-pale">
      {countBusy(news)}
      <Spinner color="#f4f4f6" />
    </span>
  );
}
