import { BrokFace } from '../parts/BrokFace.tsx';
import { nth } from '../parts/order.ts';
import type { NotchState } from '../state/types.ts';
import { useNotch } from '../state/useNotch.ts';
import { swapNow } from './swap.ts';
import { Swapped, Talking } from './Talking.tsx';
import { TalkSign } from './TalkSign.tsx';
import { TalkWords } from './TalkWords.tsx';

function labelOf({ phase, isCommand, isPolishing, isFinished }: NotchState) {
  if (isFinished) return 'Done';
  if (phase === 'listening') return isCommand ? 'Command' : 'Dictating';
  return isPolishing ? 'Polishing' : 'Typing';
}

function moodOf({ phase, isFinished }: NotchState) {
  if (isFinished) return 'done';
  return phase === 'listening' ? 'listening' : 'working';
}

function hintOf({ phase, isHeld, isCommand, news }: NotchState) {
  if (phase !== 'listening') return '';
  if (!isHeld) return 'Click to stop';
  return news.language && !isCommand ? `Let go to type it in ${news.language}` : 'Let go to type it';
}

export function TalkView() {
  const state = useNotch();
  const swap = swapNow(state);
  if (swap) return <Swapped text={swap} />;
  return state.isDictating || state.isTyping || state.isFinished ? <Dictating /> : <Talking />;
}

function Dictating() {
  const state = useNotch();
  const hint = hintOf(state);
  return (
    <>
      <div className="ears px-16">
        <span className="ear text-pink">
          <BrokFace size={22} mood={moodOf(state)} className="talking" />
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
