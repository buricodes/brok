import { Logo } from '@/components/Logo.tsx';
import { FieldShape, SwitchShape, TrackShape, Words } from '@/components/waiting/shapes.tsx';
import { Shapes, Waiting } from '@/components/waiting/Waiting.tsx';
import { SettingRow } from '../SettingRow.tsx';
import { SettingsSection } from '../SettingsSection.tsx';
import { HEIGHT, lineThrough, WIDTH, yOf } from './chartScale.ts';
import { BILLS_TEXT, BILLS_TITLE } from './billWords.ts';

export const WaitingWeek = () => (
  <Waiting what="how much of the week is used">
    <div className="mt-14 flex flex-wrap items-end gap-22">
      <Words look="hero" sizes={[96, 34]} className="min-w-174" />
      <p className="max-w-lead pb-1 text-lead tracking-lead">
        <b className="font-semibold">of this week is used.</b>
        <Words sizes={[44, 28, 52, 36]} className="mt-8 flex" />
      </p>
      <div className="w-176 pb-5 text-action leading-20 text-muted roomy:ms-auto">
        <div className="mb-7 flex justify-between">
          <span>This session</span>
          <Words sizes={[24]} />
        </div>
        <TrackShape className="h-4" />
        <div className="mt-6">
          <Words sizes={[36, 40, 28]} />
        </div>
      </div>
    </div>
    <WeekShape />
    <div className="mt-8 h-18" />
  </Waiting>
);

const SOFT_CURVE = {
  gone: 0.58,
  used: 40,
  points: [
    { at: 0, used: 0 },
    { at: 0.09, used: 3 },
    { at: 0.17, used: 11 },
    { at: 0.29, used: 14 },
    { at: 0.38, used: 25 },
    { at: 0.49, used: 29 },
    { at: 0.58, used: 40 },
  ],
};
const LEVELS = [100, 50, 0];

const WeekShape = () => (
  <svg
    viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
    preserveAspectRatio="none"
    className="mt-26 h-232 w-full animate-waiting-shown overflow-visible *:[vector-effect:non-scaling-stroke]"
  >
    {LEVELS.map(used => (
      <path key={used} d={`M0 ${yOf(used).toFixed(1)}H${WIDTH}`} className="stroke-axis-faint" />
    ))}
    <g className="breathes">
      <path
        d={`${lineThrough(SOFT_CURVE)}L${SOFT_CURVE.gone * WIDTH} ${HEIGHT}L0 ${HEIGHT}Z`}
        className="fill-track-soft opacity-40"
      />
      <path
        d={lineThrough(SOFT_CURVE)}
        className="fill-none stroke-track-soft [vector-effect:non-scaling-stroke]"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
    </g>
  </svg>
);

export const WaitingPaid = () => (
  <Shapes>
    <SettingsSection title={BILLS_TITLE} description={BILLS_TEXT}>
      <div className="mt-6">
        <SettingRow
          title="Claude plan"
          note={<Words sizes={[28, 34, 30]} />}
          picture={<Logo name="Claude" />}
        >
          <Words sizes={[48, 14, 24, 28]} />
        </SettingRow>
      </div>
    </SettingsSection>
  </Shapes>
);

export const WaitingLimits = () => (
  <Shapes>
    <SettingsSection title="Limits">
      <SettingRow title="Most your Bots can use" note={<Words sizes={[28, 34, 40, 22, 36, 44]} />}>
        {['A day $', 'A month $'].map(period => (
          <span key={period} className="flex items-center gap-8 text-action whitespace-nowrap text-dim">
            {period}
            <FieldShape words={[50]} className="w-84" />
          </span>
        ))}
      </SettingRow>
      <SettingRow
        title="Tell me when a Bot uses far more than usual"
        note="Over $5 in a day and three times its average"
      >
        <SwitchShape />
      </SettingRow>
    </SettingsSection>
  </Shapes>
);
