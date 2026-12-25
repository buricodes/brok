import type { TextSpot } from '@shared/askCards.ts';
import { cn } from '@/lib/cn.ts';
import { useKeptState } from '@/lib/useKeptState.ts';
import { keepEndInView } from '../../chatPlace.ts';

const FEW = 4;

interface ChangedTextProps {
  spots: TextSpot[];
  isDone: boolean;
  rowId: string;
}

export function ChangedText({ spots, isDone, rowId }: ChangedTextProps) {
  const [showsAll, setShowsAll] = useKeptState(`all-changes-${rowId}`, false);
  const shown = showsAll ? spots : spots.slice(0, FEW);
  return (
    <>
      <div className="mt-10">
        {shown.map((spot, place) => (
          <Spot key={place} spot={spot} isDone={isDone} />
        ))}
      </div>
      {spots.length > shown.length && (
        <button type="button" onClick={() => keepEndInView(() => setShowsAll(true))}>
          {`Show all ${spots.length}`}
        </button>
      )}
    </>
  );
}

const Spot = ({ spot, isDone }: { spot: TextSpot; isDone: boolean }) => (
  <p className="mx-0 mt-8 mb-0 w-fit animate-ask-words text-changed text-pretty wrap-anywhere whitespace-pre-wrap text-text">
    {spot.end && !isDone && <small className="block text-note text-dim">At the end</small>}
    {spot.segs.map((piece, place) => (
      <Piece key={place} piece={piece} isDone={isDone} />
    ))}
  </p>
);

function Piece({ piece: { t, was, now }, isDone }: { piece: TextSpot['segs'][number]; isDone: boolean }) {
  if (t !== undefined) return <span className="text-dim">{t}</span>;
  return (
    <>
      {was && !isDone && (
        <>
          <s className="me-4 font-normal text-count line-through decoration-count decoration-1">
            <span className="unseen">was </span>
            {was}
          </s>
          {now && ' '}
        </>
      )}
      {now && (
        <span
          className={cn(
            'underline decoration-[1.5px] underline-offset-5',
            isDone ? 'font-normal decoration-transparent' : 'font-semibold decoration-pink',
          )}
        >
          {now}
        </span>
      )}
    </>
  );
}
