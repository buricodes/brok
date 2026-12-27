import { CardButton } from '../shared/CardButton.tsx';
import type { useGoTo } from './useGoTo.ts';

export function AreYouSure({ going }: { going: ReturnType<typeof useGoTo> }) {
  const { asks, go, forget, isGoing } = going;
  if (!asks) return null;
  return (
    <div role="alert" className="mt-14">
      <p className="m-0 text-control text-pretty wrap-anywhere">{asks.words}</p>
      <div className="mt-10 flex flex-wrap items-center gap-10">
        <CardButton look="primary" disabled={isGoing} onClick={() => go(asks.lookId, true)}>
          Go back anyway
        </CardButton>
        <CardButton look="ghost" onClick={forget}>
          Leave it as it is
        </CardButton>
      </div>
    </div>
  );
}
