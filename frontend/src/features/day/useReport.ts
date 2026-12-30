import { useCallback, useEffect, useEffectEvent, useRef, useState } from 'react';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import type { z } from 'zod';
import {
  daySchema,
  mainBotSchema,
  summarySchema,
  weekOfDaysSchema,
  type Day,
  type DaySettings,
  type Summary,
  type WeekOfDays,
} from '@shared/day.ts';
import { getFromBrok, postToBrok } from '@/lib/api.ts';
import { doneSchema } from '@/lib/saving.ts';
import { today } from './words.ts';

export type View = 'day' | 'week';
export interface Report {
  view: View;
  day: Day;
  week?: WeekOfDays;
  summary?: Summary;
}

const LOOK_AGAIN_MS = 60_000;

const ask = <Data>(address: string, input: object, schema: z.ZodType<Data>) =>
  postToBrok(address, input, schema).catch(() => undefined);
export const tellDay = (what: string, input: object) => ask(`/brok/day/${what}`, input, doneSchema);
const askSummary = (input: object) => ask('/brok/day/summary', input, summarySchema);

const KEPT = ['day-report'];

function keptReport(queries: QueryClient, view: View): Report | undefined {
  const kept = queries.getQueryData<Report>(KEPT);
  if (!kept || kept.day.date !== today() || (view === 'week' && !kept.week)) return undefined;
  return { ...kept, view };
}

export function useReport(firstView: View, isHeld: boolean) {
  const queries = useQueryClient();
  const [report, setReport] = useState(() => keptReport(queries, firstView));
  const [isWriting, setIsWriting] = useState(false);
  const wanted = useRef({ view: firstView, day: '', turn: 0 });
  const mainBot = useRef<string>(undefined);

  const load = useCallback(async (change: { view?: View; day?: string; fresh?: boolean } = {}) => {
    const { fresh = false, ...place } = change;
    const mine = { ...wanted.current, ...place, turn: wanted.current.turn + 1 };
    wanted.current = mine;
    const isLate = () => wanted.current.turn !== mine.turn;
    const date = mine.day || today();
    const comingSummary = askSummary({ day: date, fresh });
    const [day, week] = await Promise.all([
      ask('/brok/day', { day: date }, daySchema),
      mine.view === 'week' ? ask('/brok/day/week', {}, weekOfDaysSchema) : undefined,
    ]);
    if (isLate()) return;
    setIsWriting(false);
    if (day)
      setReport(last => ({
        view: mine.view,
        day,
        week: week ?? last?.week,
        summary: last?.summary?.date === date ? last.summary : undefined,
      }));
    const summary = await comingSummary;
    if (isLate()) return;
    setReport(last => last && { ...last, summary });
    mainBot.current ??= await getFromBrok('/brok/notch', mainBotSchema).then(
      ({ main }) => main ?? undefined,
      () => undefined,
    );
  }, []);

  useEffect(() => {
    if (report) queries.setQueryData(KEPT, report);
  }, [queries, report]);

  const lookAgain = useEffectEvent(() => {
    const day = wanted.current.day || today();
    if (!document.hidden && day === today() && !isHeld) void load();
  });
  useEffect(() => {
    queueMicrotask(() => void load());
    const timer = setInterval(() => lookAgain(), LOOK_AGAIN_MS);
    return () => clearInterval(timer);
  }, [load]);

  return {
    report,
    load,
    isWriting,
    writeAgain() {
      setIsWriting(true);
      void load({ fresh: true });
    },
    async change(what: string, input: object) {
      await tellDay(what, input);
      await load();
    },
    async refreshSummary(day: string) {
      const summary = await askSummary({ day });
      setReport(last => last && { ...last, summary });
    },
    showSettings: (settings: Partial<DaySettings>) =>
      setReport(
        last => last && { ...last, day: { ...last.day, settings: { ...last.day.settings, ...settings } } },
      ),
    getMainBot: () => mainBot.current,
  };
}
export type ReportTools = ReturnType<typeof useReport>;
