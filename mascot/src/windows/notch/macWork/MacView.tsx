import { MainButton } from '../parts/Button.tsx';
import { nth } from '../parts/order.ts';
import { PanelHead } from '../parts/PanelHead.tsx';
import { Steps } from '../parts/StepRow.tsx';
import { elapsedSince } from '../parts/times.ts';
import { useNotch } from '../state/useNotch.ts';
import { stopMac } from './stopMac.ts';

export function MacView() {
  const { news, time } = useNotch();
  if (!news.mac) return null;
  const { steps, doing, goal, startedAt } = news.mac;
  return (
    <>
      <PanelHead title="Brok" pose="bob" mood="working">
        <span className="ear num font-medium text-soft">{elapsedSince(startedAt, time)}</span>
      </PanelHead>
      <div className="body flex flex-col gap-12 px-20 pt-10 pb-18">
        <div className="in text-22 leading-tight font-semibold tracking-title" style={nth(0)}>
          Using your <span className="sf text-26 text-pink">Mac</span>
        </div>
        <div className="in goal" style={nth(1)}>
          {goal}
        </div>
        <div className="in flex flex-col gap-7" style={nth(2)}>
          <Steps steps={steps.length ? steps : [doing]} color="#ff7fbf" />
        </div>
        <div className="in mt-2 flex items-center gap-10" style={nth(3)}>
          <MainButton onPress={stopMac}>Stop</MainButton>
          <span className="hint">Click here and tell Brok what to change, or press Esc twice to stop</span>
        </div>
      </div>
    </>
  );
}
