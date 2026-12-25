import type { ReactNode } from 'react';
import { AskCard } from '../asks/AskCard.tsx';
import { DayGlance } from '../day/DayGlance.tsx';
import { useNotch } from '../state/useNotch.ts';
import { WorkHero } from '../work/WorkHero.tsx';
import { WorkRows } from '../work/WorkRows.tsx';
import { AllQuiet } from './AllQuiet.tsx';
import { OpenHead } from './OpenHead.tsx';
import { openLayout } from './openLayout.ts';
import { PlanRow } from './PlanRow.tsx';
import { ReadyRows } from './ReadyRows.tsx';
import { TalkBar } from './TalkBar.tsx';

export function OpenView() {
  const state = useNotch();
  const layout = openLayout(state);
  return (
    <>
      <OpenHead />
      {layout === 'busy' && <BusyBody />}
      {layout === 'day' && (
        <TwoColumns left={<DayGlance />}>
          <TalkBar place={6} />
        </TwoColumns>
      )}
      {layout === 'reading' && (
        <TwoColumns left={<AllQuiet />}>
          <TalkBar place={4} />
        </TwoColumns>
      )}
      {layout === 'quiet' && (
        <div className="body flex flex-col gap-14 px-18 pt-12 pb-18">
          <AllQuiet />
          <PlanRow place={3} />
          <TalkBar place={4} />
        </div>
      )}
    </>
  );
}

const Reading = () => (
  <div className="flex min-w-0 flex-col gap-14">
    <ReadyRows place={2} />
    <PlanRow place={3} />
  </div>
);

const TwoColumns = ({ left, children }: { left: ReactNode; children: ReactNode }) => (
  <div className="body flex flex-col gap-16 px-18 pt-8 pb-18">
    <div className="grid grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] gap-24">
      <div className="flex min-w-0 flex-col gap-14">{left}</div>
      <Reading />
    </div>
    {children}
  </div>
);

function BusyBody() {
  const { pending, news } = useNotch();
  const [first, ...rest] = news.working;
  return (
    <div className="body flex flex-col gap-16 px-16 pt-10 pb-16">
      <div className="grid grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)] gap-24">
        <div className="flex min-w-0 flex-col gap-16">
          {pending.length > 0 && (
            <>
              <AskCard place={0} />
              <WorkRows title="Working" bots={news.working} place={1} />
            </>
          )}
          {!pending.length && first && (
            <>
              <WorkHero bot={first} place={0} doneShown={rest.length ? 0 : 2} />
              <WorkRows title="Also working" bots={rest} place={1} />
            </>
          )}
        </div>
        <Reading />
      </div>
      <TalkBar place={4} />
    </div>
  );
}
