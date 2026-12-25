import { z } from 'zod';

const minutesSchema = z.record(z.string(), z.number());

export const segmentSchema = z.object({
  start: z.number(),
  end: z.number(),
  app: z.string().nullish(),
  cat: z.string(),
  title: z.string().nullish(),
  display: z.string().nullish(),
  onscreen: z.boolean().nullish(),
  paused: z.boolean().nullish(),
});
export type Segment = z.infer<typeof segmentSchema>;

const displaySchema = z.object({
  id: z.string(),
  name: z.string().nullish(),
  builtIn: z.boolean().nullish(),
  main: z.boolean().nullish(),
  segments: z.array(segmentSchema),
});

const daySettingsSchema = z.object({
  paused: z.object({ until: z.number().nullish() }).nullish(),
  never: z.array(z.string()),
  goal: z.number(),
  nudgeAfter: z.number(),
  nudgesOff: z.boolean(),
  nudgeOnly: z.array(z.string()),
  switchNudgeOff: z.boolean(),
  calendar: z.boolean(),
  calendarError: z.string().nullish(),
  videoTitles: z.boolean(),
});
export type DaySettings = z.infer<typeof daySettingsSchema>;

export const daySchema = z.object({
  date: z.string(),
  firstDay: z.string().nullish(),
  now: z.number().nullish(),
  first: z.number().nullish(),
  last: z.number().nullish(),
  active: z.number(),
  away: z.number(),
  focus: z.number(),
  focusGoal: z.number(),
  switches: z.number(),
  byCat: minutesSchema,
  byApp: minutesSchema,
  onScreen: minutesSchema,
  switchesByHour: z.array(z.number()),
  blocks: z.array(z.object({ start: z.number(), end: z.number(), main: z.string().nullish() })),
  longest: z.object({ start: z.number(), end: z.number() }).nullish(),
  pairs: z.array(z.object({ a: z.string(), b: z.string(), n: z.number() })),
  meetings: z.array(z.object({ start: z.number(), end: z.number(), title: z.string() })),
  videos: z.array(z.object({ title: z.string(), site: z.string(), min: z.number() })).nullish(),
  segments: z.array(segmentSchema),
  lanes: z.array(displaySchema).nullish(),
  apps: z.record(z.string(), z.object({ cat: z.string(), catBy: z.string().nullish() })).nullish(),
  usual: z
    .object({
      days: z.number(),
      active: z.number(),
      focus: z.number(),
      switches: z.number(),
      byCat: minutesSchema,
    })
    .nullish(),
  settings: daySettingsSchema,
});
export type Day = z.infer<typeof daySchema>;

const ideaSchema = z.object({
  id: z.string(),
  kind: z.string().nullish(),
  title: z.string(),
  body: z.string(),
  gainText: z.string().nullish(),
  why: z.array(z.string()).nullish(),
  ranges: z.array(z.tuple([z.number(), z.number()])).nullish(),
  state: z.string().nullish(),
  since: z.string().nullish(),
});
export type Idea = z.infer<typeof ideaSchema>;

const comparedSchema = z.object({
  label: z.string(),
  sub: z.string(),
  before: z.number(),
  after: z.number(),
  unit: z.string(),
});
export type Compared = z.infer<typeof comparedSchema>;

export const summarySchema = z.object({
  date: z.string(),
  headline: z.string().nullish(),
  wins: z.array(z.string()).nullish(),
  ideas: z.array(ideaSchema).nullish(),
  beforeAfter: z
    .object({
      title: z.string().nullish(),
      since: z.string(),
      days: z.number(),
      rows: z.array(comparedSchema),
    })
    .nullish(),
});
export type Summary = z.infer<typeof summarySchema>;

const weekDaySchema = z.object({
  date: z.string(),
  byCat: minutesSchema,
  focus: z.number(),
  switches: z.number(),
  active: z.number(),
});
export type WeekDay = z.infer<typeof weekDaySchema>;

export const weekOfDaysSchema = z.object({
  from: z.string(),
  to: z.string(),
  days: z.array(weekDaySchema),
  focusByHour: z.array(z.object({ date: z.string(), minutes: z.array(z.number()) })),
  byCatLastWeek: minutesSchema.nullish(),
  best: z.object({ date: z.string(), focus: z.number() }).nullish(),
  longest: z.object({ date: z.string(), start: z.number(), end: z.number() }).nullish(),
});
export type WeekOfDays = z.infer<typeof weekOfDaysSchema>;

export const mainBotSchema = z.object({ main: z.string().nullish() });
