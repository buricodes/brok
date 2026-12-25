import type { ReadyItem } from '@shared/notch.ts';
import { Press } from '../parts/Button.tsx';
import { NotchFace } from '../parts/NotchFace.tsx';
import { nth } from '../parts/order.ts';
import { howLongAgo } from '../parts/times.ts';
import { botOf } from '../state/bots.ts';
import { useNotch } from '../state/useNotch.ts';
import { openReady } from './ready.ts';

export function ReadyRows({ place }: { place: number }) {
  const { ready } = useNotch().news;
  if (!ready.length)
    return (
      <div className="in pt-4 text-13 text-quiet" style={nth(place)}>
        Nothing new to read yet.
      </div>
    );
  return (
    <div className="in flex flex-col gap-2" style={nth(place)}>
      <div className="cap">Ready for you</div>
      {ready.map(item => (
        <ReadyRow key={item.id} item={item} />
      ))}
    </div>
  );
}

function ReadyRow({ item: { id, botId, botName, title, at, read } }: { item: ReadyItem }) {
  const { news, time } = useNotch();
  return (
    <Press className="row h-44" data-ready={id} onPress={() => openReady(id)}>
      <span className="relative flex size-28 flex-none items-center justify-center rounded-[8px] bg-tile">
        <NotchFace bot={botOf(news, botId)} size={18} />
        {!read && (
          <span className="absolute -top-2 -right-2 size-7 rounded-half bg-blue shadow-[0_0_0_2px_#000]" />
        )}
      </span>
      <span className="rt">
        <b>{title}</b>
        <span>
          {botName} · {howLongAgo(at, time)}
        </span>
      </span>
      <span className="flex-none text-12 font-semibold text-pale">Open</span>
    </Press>
  );
}
