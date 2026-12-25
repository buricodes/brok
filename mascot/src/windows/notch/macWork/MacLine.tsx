import { BrokFace } from '../parts/BrokFace.tsx';
import { Dot, Spinner } from '../parts/signs.tsx';
import { elapsedSince } from '../parts/times.ts';
import { useNotch } from '../state/useNotch.ts';

export function MacLine() {
  const { news, pending, time } = useNotch();
  if (!news.mac) return null;
  return (
    <div className="ears wide">
      <span className="ear text-11">
        <BrokFace size={21} className="bob" />
        <span className="doing">{news.mac.doing}</span>
      </span>
      {pending.length ? (
        <span className="ear gap-6 text-11 text-amber">
          <Dot color="#FFB224" />
          Needs you
        </span>
      ) : (
        <span className="ear num gap-6 text-11 text-pale">
          {elapsedSince(news.mac.startedAt, time)}
          <Spinner />
        </span>
      )}
    </div>
  );
}
