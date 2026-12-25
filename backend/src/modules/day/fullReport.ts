import { categoryOf, whoSorted } from './categories.ts';
import { endOfDay, reportOf } from './report.ts';
import { memory } from './repository.ts';
import { runsOf } from './runs.ts';
import { segmentsOf } from './segments.ts';
import { roundedSpan } from './time.ts';
import type { AppInfo, FullDay, Segment, Segments, TrimmedSegment } from './types.ts';
import { usualFor } from './usual.ts';

const RUN_MINUTES = 3;

const trimmed = (segment: Segment): TrimmedSegment => ({
  ...roundedSpan(segment),
  app: segment.app,
  cat: segment.cat,
  title: segment.title || undefined,
  display: segment.display || undefined,
  onscreen: segment.onscreen || undefined,
  paused: segment.paused || undefined,
});

export function appsOf({ segments, lanes }: Segments) {
  const apps: Record<string, AppInfo> = {};
  for (const { app } of [...segments, ...Object.values(lanes).flat()])
    if (app && !apps[app]) apps[app] = { name: app, cat: categoryOf(app), catBy: whoSorted(app) };
  return apps;
}

export function fullReportOf(day: string): FullDay {
  const recorded = segmentsOf(day);
  const { segments, lanes } = recorded;
  const report = reportOf(day);
  return {
    ...report,
    segments: segments.map(trimmed),
    lanes: Object.entries(lanes).map(([id, lane]) => ({
      id,
      ...(memory().displays[id] || { name: id }),
      segments: lane.map(trimmed),
    })),
    apps: appsOf(recorded),
    runs3: runsOf(segments, { until: report.now ?? endOfDay(segments)!, step: RUN_MINUTES }),
    usual: usualFor(day),
  };
}
