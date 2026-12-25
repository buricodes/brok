import { BrokFace } from '../parts/BrokFace.tsx';
import { Button, MainButton } from '../parts/Button.tsx';
import { nth } from '../parts/order.ts';
import { useNotch } from '../state/useNotch.ts';
import { DAY_COLORS } from './categories.ts';
import { answerNudge } from './dayActions.ts';
import { Swatch } from './DayChip.tsx';
import { DayTick } from './DayEnd.tsx';
import { lengthOf } from './dayTimes.ts';

export function DayNudge() {
  const nudge = useNotch().nudge?.given;
  if (!nudge) return null;
  const { kind, app, after, title, sub, actions } = nudge;
  return (
    <>
      <div className="ears px-14">
        <BrokFace size={22} />
        {kind === 'focus' ? (
          <span className="ear gap-6 text-11 text-pale">
            <DayTick size={14} />
            Nice stretch
          </span>
        ) : (
          <span className="ear num gap-6 text-11 text-pale">
            <Swatch color={DAY_COLORS.watch} />
            {app}, {lengthOf(after ?? 0)}
          </span>
        )}
      </div>
      <div className="body dk-nb gap-12 px-18 pt-4 pb-18">
        <div className="in" style={nth(0)}>
          <div className="text-15 font-semibold tracking-head">{title}</div>
          <div className="dk-sub mt-3 text-[12.5px]">{sub}</div>
        </div>
        <div className="in flex items-center gap-8" style={nth(1)}>
          {(actions ?? []).map((action, place) => {
            const Kind = place ? Button : MainButton;
            return (
              <Kind key={action.do} onPress={() => answerNudge(nudge.id, action.do)}>
                {action.label}
              </Kind>
            );
          })}
          <span className="hint ml-auto">{kind === 'watch' && 'Brok never blocks anything'}</span>
        </div>
      </div>
      <span className="dk-timer" aria-hidden="true" />
    </>
  );
}
