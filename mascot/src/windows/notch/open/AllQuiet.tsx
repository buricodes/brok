import { nth } from '../parts/order.ts';
import { clockOf } from '../parts/times.ts';
import { botOf } from '../state/bots.ts';
import { useNotch } from '../state/useNotch.ts';

export function AllQuiet() {
  const { news, time } = useNotch();
  const { next } = news;
  return (
    <div>
      <div className="in text-22 font-semibold tracking-title" style={nth(0)}>
        All <span className="sf text-26">quiet</span>
      </div>
      <div className="in mt-4 text-13 text-soft" style={nth(1)}>
        {next
          ? `Nothing needs you. ${botOf(news, next.botId).name} runs next, ${clockOf(next.at, time)}.`
          : 'Nothing needs you right now.'}
      </div>
    </div>
  );
}
