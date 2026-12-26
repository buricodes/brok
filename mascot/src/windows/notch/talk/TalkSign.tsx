import { DoneSign, Spinner } from '../parts/signs.tsx';
import type { NotchState } from '../state/types.ts';

export function TalkSign({ state: { isFinished, phase } }: { state: NotchState }) {
  if (isFinished)
    return (
      <span className="ear">
        <DoneSign size={16} />
      </span>
    );
  if (phase === 'thinking')
    return (
      <span className="ear">
        <Spinner size={16} />
      </span>
    );
  return (
    <span className="eq ear">
      <span />
      <span />
      <span />
      <span />
      <span />
    </span>
  );
}
