import { SideBySide } from '../parts/Section.tsx';
import { spanOf } from '../runs.ts';
import type { Report, ReportTools } from '../useReport.ts';
import { AppsUsed } from './AppsUsed.tsx';
import { BeforeAfter } from './BeforeAfter.tsx';
import { BrokNote } from './BrokNote.tsx';
import { DayTiles } from './DayTiles.tsx';
import { Ideas } from './Ideas.tsx';
import { Privacy, type Forget } from './Privacy.tsx';
import { Switching } from './Switching.tsx';
import { Timeline } from './Timeline.tsx';
import { Watched } from './Watched.tsx';
import { WhereTimeWent } from './WhereTimeWent.tsx';

export interface DayReportProps {
  report: Report;
  tools: ReportTools;
  forget: Forget;
  onPicking: (isPicking: boolean) => void;
  onTalk: () => void;
}

export function DayReport({ report, tools, forget, onPicking, onTalk }: DayReportProps) {
  const { day, summary } = report;
  const span = spanOf(day);
  return (
    <>
      {summary?.headline && <BrokNote summary={summary} tools={tools} onTalk={onTalk} />}
      <DayTiles day={day} />
      <Timeline day={day} span={span} />
      <SideBySide>
        <WhereTimeWent day={day} />
        <AppsUsed day={day} onPicking={onPicking} load={tools.load} />
      </SideBySide>
      <Switching day={day} span={span} />
      {!!day.videos?.length && <Watched videos={day.videos} />}
      <Ideas ideas={summary?.ideas ?? []} day={day} span={span} tools={tools} />
      {summary?.beforeAfter && <BeforeAfter {...summary.beforeAfter} />}
      <Privacy day={day} tools={tools} forget={forget} />
    </>
  );
}
