import { BrokFace } from '../parts/BrokFace.tsx';
import { nth } from '../parts/order.ts';
import { DoneSign, Spinner } from '../parts/signs.tsx';
import type { NotchState } from '../state/types.ts';
import { useNotch } from '../state/useNotch.ts';
import { TalkWords } from './TalkWords.tsx';

function labelOf({ phase, isDictating, isCommand, isPolishing, isFinished }: NotchState) {
  if (isFinished) return 'Done';
  if (phase === 'listening') {
    if (isDictating) return isCommand ? 'Command' : 'Dictating';
    return 'Listening';
  }
  if (phase !== 'thinking') return 'Brok';
  if (isPolishing) return 'Polishing';
  return isDictating ? 'Typing' : 'Thinking';
}

function listeningHint({ isHeld, isDictating, isCommand, news }: NotchState) {
  if (!isHeld) return 'Click to stop · Brok answers out loud';
  if (!isDictating) return 'Let go when you are done';
  return news.language && !isCommand ? `Let go to type it in ${news.language}` : 'Let go to type it';
}
function hintOf(state: NotchState) {
  if (state.phase === 'listening') return listeningHint(state);
  if (state.phase !== 'speaking') return '';
  if (!state.canCutIn) return 'Click to stop';
  return `Just talk to cut in · click to ${state.isConversation ? 'end' : 'stop'}`;
}

export function TalkView() {
  const state = useNotch();
  const hint = hintOf(state);
  return (
    <>
      <div className="ears px-16">
        <span className="ear text-pink">
          <BrokFace size={22} className="talking" />
          {labelOf(state)}
        </span>
        <TalkSign state={state} />
      </div>
      <div className="body px-22 pt-10 pb-16">
        <TalkWords />
        {hint && (
          <div className="hint in mt-10" style={nth(1)}>
            {hint}
          </div>
        )}
      </div>
    </>
  );
}

function TalkSign({ state: { isFinished, phase } }: { state: NotchState }) {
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
