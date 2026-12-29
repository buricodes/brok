import { NotchFace } from '../parts/NotchFace.tsx';
import { nth } from '../parts/order.ts';
import { Dot } from '../parts/signs.tsx';
import { botOf } from '../state/bots.ts';
import { useNotch } from '../state/useNotch.ts';
import { AskButtons } from './AskButtons.tsx';
import { isYesOrNo } from './asks.ts';
import { AskTitle } from './AskTitle.tsx';

export function AskView() {
  const { pending, news } = useNotch();
  const [item] = pending;
  if (!item) return null;
  return (
    <>
      <div className="ears px-14">
        <span className="ear">
          <NotchFace bot={botOf(news, item.botId)} size={22} mood="needs" className="sway ringed" />
          {item.botName}
        </span>
        <span className="ear text-11 text-amber">
          <Dot color="#FFB224" />
          Needs you{pending.length > 1 && ` · 1 of ${pending.length}`}
        </span>
      </div>
      <div className="body px-18 pt-10 pb-16">
        <div className="in text-16 font-semibold tracking-head" style={nth(0)}>
          <AskTitle item={item} />
        </div>
        {item.summary && (
          <div className="quote in mt-8" style={nth(1)}>
            {item.summary}
          </div>
        )}
        <div className="in mt-10 flex items-center gap-8" style={nth(2)}>
          <AskButtons item={item} />
          <span className="hint ml-auto">{isYesOrNo(item) && 'or click here and say yes or no'}</span>
        </div>
      </div>
    </>
  );
}
