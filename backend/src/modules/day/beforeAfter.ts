import { reportOf } from './report.ts';
import { memory } from './repository.ts';
import { DAY_MS, dayOf, midnightOf } from './time.ts';
import type { BeforeAfter, Compared, IdeaChoice } from './ideaTypes.ts';
import type { Day } from './types.ts';

const DAYS_TO_TRY = 3;
const DAYS_BEFORE = 7;
const LEAST_ACTIVE_MINUTES = 60;
const LEAST_DAYS = 2;

type TriedIdea = IdeaChoice & { id: string; since: string };

const isTriedLongEnough = ({ state, since }: IdeaChoice) =>
  state === 'trying' && !!since && Date.now() - midnightOf(since) >= DAYS_TO_TRY * DAY_MS;

function newestTried(): TriedIdea | undefined {
  return Object.entries(memory().ideas)
    .filter(([, choice]) => isTriedLongEnough(choice))
    .map(([id, choice]) => ({ ...choice, id, since: choice.since! }))
    .sort((one, other) => (other.since > one.since ? 1 : -1))[0];
}

function activeDays(from: number, to: number) {
  const reports: Day[] = [];
  for (let time = from; time < to; time += DAY_MS) reports.push(reportOf(dayOf(time + DAY_MS / 2)));
  return reports.filter(report => report.active >= LEAST_ACTIVE_MINUTES);
}

const averageOf = (reports: Day[], measure: (report: Day) => number) =>
  Math.round(reports.reduce((sum, report) => sum + measure(report), 0) / reports.length);
const averageBlock = ({ blocks, focus }: Day) => (blocks.length ? focus / blocks.length : 0);

export function beforeAfter(): BeforeAfter | null {
  const tried = newestTried();
  if (!tried) return null;
  const start = midnightOf(tried.since);
  const after = activeDays(start, Date.now() - DAY_MS);
  const before = activeDays(start - DAYS_BEFORE * DAY_MS, start);
  if (after.length < LEAST_DAYS || before.length < LEAST_DAYS) return null;
  const compare = (
    label: string,
    sub: string,
    unit: Compared['unit'],
    measure: (report: Day) => number,
  ): Compared => ({
    label,
    sub,
    before: averageOf(before, measure),
    after: averageOf(after, measure),
    unit,
  });
  const rows = [
    compare('Average focus stretch', 'Building and Learning', 'min', averageBlock),
    compare('Switches a day', 'Every app', 'count', report => report.switches),
  ];
  const app = tried.id.split(':')[1]?.split('+')[0];
  if (app) rows.push(compare(`Time in ${app}`, 'A day', 'min', report => report.byApp[app] || 0));
  return { ideaId: tried.id, title: tried.title || '', since: tried.since, days: after.length, rows };
}
