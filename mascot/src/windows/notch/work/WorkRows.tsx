import type { WorkingBot } from '@shared/notch.ts';
import { Press } from '../parts/Button.tsx';
import { NotchFace } from '../parts/NotchFace.tsx';
import { nth } from '../parts/order.ts';
import { elapsedSince } from '../parts/times.ts';
import { showBot } from '../state/actions.ts';
import { useNotch } from '../state/useNotch.ts';

interface WorkRowsProps {
  title: string;
  bots: WorkingBot[];
  place: number;
}

export function WorkRows({ title, bots, place }: WorkRowsProps) {
  const { time } = useNotch();
  if (!bots.length) return null;
  return (
    <div className="in flex flex-col gap-2" style={nth(place)}>
      <div className="cap">{title}</div>
      {bots.map(bot => (
        <Press key={bot.id} className="row h-48" data-job={bot.id} onPress={() => showBot(bot.id)}>
          <NotchFace bot={bot} size={26} mood="working" className="bob" />
          <span className="rt">
            <b>{bot.name}</b>
            <span className="shim">{bot.step}</span>
          </span>
          <span className="num flex-none text-11 text-quiet">{elapsedSince(bot.startedAt, time)}</span>
        </Press>
      ))}
    </div>
  );
}
