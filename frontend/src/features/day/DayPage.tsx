import { useState } from 'react';
import { sendToBot } from '@/lib/messageToBot.ts';
import { useSecondPress } from '@/lib/useSecondPress.ts';
import { PageHead } from './PageHead.tsx';
import { TipArea } from './parts/Tips.tsx';
import { PausedNotice } from './PausedNotice.tsx';
import { DayReport, type DayReportProps } from './report/DayReport.tsx';
import { FirstDays } from './report/FirstDays.tsx';
import { useReport, type View } from './useReport.ts';
import { WaitingDay } from './WaitingDay.tsx';
import { WeekReport } from './week/WeekReport.tsx';
import { longDate } from './words.ts';

interface DayPageProps {
  view?: View;
  onOpenChat: (botId: string) => void;
}

const FORGET_MS = 4000;
const ENOUGH_MINUTES = 15;

export function DayPage({ view: firstView = 'day', onOpenChat }: DayPageProps) {
  const [isPicking, setIsPicking] = useState(false);
  const forget = useSecondPress(FORGET_MS);
  const tools = useReport(firstView, isPicking || !!forget.pressed);
  const { report } = tools;

  async function talk(date: string) {
    const bot = tools.getMainBot();
    if (!bot) return;
    const about = `Let's talk about my day (${longDate(date)}). Use my_day and help me think it through.`;
    await sendToBot(bot, about);
    onOpenChat(bot);
  }

  const view = report?.view ?? firstView;
  return (
    <TipArea className="relative h-full overflow-y-auto text-day-body text-text scheme-dark system-scrollbar">
      <div className="mx-auto flex max-w-1008 flex-col px-32 pt-24 pb-48">
        <PageHead report={report} view={view} tools={tools} />
        {report ? (
          <Reports
            {...{ report, tools, forget }}
            onPicking={setIsPicking}
            onTalk={() => void talk(report.day.date)}
          />
        ) : (
          <WaitingDay isWeek={view === 'week'} onTryAgain={() => void tools.load()} />
        )}
      </div>
    </TipArea>
  );
}

function Reports(shared: DayReportProps) {
  const { report, tools } = shared;
  const { day, week, view } = report;
  if (view === 'week' && week) return <WeekReport week={week} goal={day.settings.goal} />;
  const Shown = day.active < ENOUGH_MINUTES ? FirstDays : DayReport;
  return (
    <>
      <PausedNotice settings={day.settings} tools={tools} />
      <Shown key={day.date} {...shared} />
    </>
  );
}
