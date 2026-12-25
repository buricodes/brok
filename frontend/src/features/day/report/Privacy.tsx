import type { Day } from '@shared/day.ts';
import type { useSecondPress } from '@/lib/useSecondPress.ts';
import { PillButton } from '../parts/PillButton.tsx';
import { Section } from '../parts/Section.tsx';
import type { ReportTools } from '../useReport.ts';
import { DayChoices } from './DayChoices.tsx';
import { NeverTracked } from './NeverTracked.tsx';

export type Forget = ReturnType<typeof useSecondPress>;

interface PrivacyProps {
  day: Day;
  tools: ReportTools;
  forget: Forget;
}

export function Privacy({ day, tools, forget }: PrivacyProps) {
  const { date, settings } = day;
  const { change } = tools;
  const isPaused = !!settings.paused;
  return (
    <Section
      title="Privacy"
      aside={
        <>
          <PillButton onClick={() => void change('pause', { paused: isPaused ? null : 'hour' })}>
            {isPaused ? 'Resume now' : 'Pause for an hour'}
          </PillButton>
          <PillButton onClick={() => void change('pause', { paused: 'tomorrow' })}>
            Pause until tomorrow
          </PillButton>
          <PillButton
            look="danger"
            onClick={() => forget.press('forget', () => void change('forget', { day: date }))}
          >
            {forget.pressed ? 'Sure? Forget this day' : 'Forget this day'}
          </PillButton>
        </>
      }
    >
      <div className="mt-12 grid grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] gap-24">
        <DayChoices day={day} tools={tools} />
        <NeverTracked names={settings.never} onChange={apps => change('never', { apps })} />
      </div>
    </Section>
  );
}
