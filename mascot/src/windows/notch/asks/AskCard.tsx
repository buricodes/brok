import { NotchFace } from '../parts/NotchFace.tsx';
import { nth } from '../parts/order.ts';
import { botOf } from '../state/bots.ts';
import { useNotch } from '../state/useNotch.ts';
import { AskButtons } from './AskButtons.tsx';
import { AskTitle } from './AskTitle.tsx';

export function AskCard({ place }: { place: number }) {
  const { pending, news } = useNotch();
  const [item] = pending;
  if (!item) return null;
  return (
    <div className="in" style={nth(place)}>
      <div className="cap text-amber">
        Needs you
        {pending.length > 1 && (
          <span className="font-medium tracking-normal text-quiet normal-case">
            {' '}
            and {pending.length - 1} more
          </span>
        )}
      </div>
      <div className="card">
        <div className="flex items-center gap-9">
          <NotchFace bot={botOf(news, item.botId)} size={22} mood="waiting" className="sway" />
          <span className="text-13 font-semibold">
            <AskTitle item={item} />
          </span>
        </div>
        {item.summary && (
          <div className="max-h-34 overflow-hidden pl-31 text-12 leading-snug text-summary">
            {item.summary}
          </div>
        )}
        <div className="mt-4 flex gap-6 pl-31">
          <AskButtons item={item} />
        </div>
      </div>
    </div>
  );
}
