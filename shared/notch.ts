import { z } from 'zod';
import { talkNewsSchema } from './talks.ts';

const botSchema = z.object({
  id: z.string(),
  name: z.string(),
  color: z.string().nullish(),
  shape: z.string().nullish(),
});
export type NotchBot = z.infer<typeof botSchema>;

const workingBotSchema = botSchema.extend({
  startedAt: z.number(),
  step: z.string(),
  kind: z.string(),
  word: z.string(),
  steps: z.array(z.string()),
});
export type WorkingBot = z.infer<typeof workingBotSchema>;

const readyItemSchema = z.object({
  id: z.string(),
  botId: z.string().nullish(),
  botName: z.string().nullish(),
  title: z.string().nullish(),
  at: z.number(),
  read: z.boolean(),
});
export type ReadyItem = z.infer<typeof readyItemSchema>;

const pendingItemSchema = z.object({
  id: z.string(),
  kind: z.string(),
  botId: z.string().nullish(),
  botName: z.string().nullish(),
  requestId: z.string().nullish(),
  summary: z.string().nullish(),
  said: z.string().nullish(),
});
export type PendingItem = z.infer<typeof pendingItemSchema>;

const sayingSchema = z.object({
  id: z.unknown().optional(),
  text: z.string(),
  marks: z.unknown().optional(),
});
export type Saying = z.infer<typeof sayingSchema>;

const macJobSchema = z.object({
  id: z.union([z.number(), z.string()]),
  botId: z.string().nullish(),
  goal: z.string(),
  doing: z.string(),
  steps: z.array(z.string()),
  said: z.array(sayingSchema),
  stopped: z.string(),
  startedAt: z.number(),
  waiting: z.unknown().optional(),
});
export type MacJob = z.infer<typeof macJobSchema>;

const spanSchema = z.object({ start: z.number(), end: z.number() });
const runSchema = spanSchema.extend({ cat: z.string().nullish(), paused: z.unknown().optional() });
export type DayRun = z.infer<typeof runSchema>;

const nudgeSchema = z.object({
  id: z.string(),
  kind: z.string(),
  app: z.string().nullish(),
  after: z.number().nullish(),
  title: z.string(),
  sub: z.string(),
  actions: z.array(z.object({ do: z.string(), label: z.string() })).nullish(),
});
export type DayNudge = z.infer<typeof nudgeSchema>;

const notchDaySchema = z.object({
  on: z.boolean(),
  date: z.string(),
  paused: z.unknown().optional(),
  focus: z.number(),
  goal: z.number(),
  active: z.number(),
  first: z.number().nullish(),
  now: z.number().nullish(),
  runs5: z.array(runSchema),
  blocks: z.array(spanSchema),
  longest: spanSchema.extend({ main: z.string().nullish() }).nullish(),
  top: z.array(z.tuple([z.string(), z.number()])),
  switches: z.number(),
  line: z.string().nullish(),
  summaryReady: z.boolean(),
  nudge: nudgeSchema.nullish(),
  soon: z.object({ title: z.string(), start: z.number() }).nullish(),
});
export type NotchDay = z.infer<typeof notchDaySchema>;

const hearsSchema = z.object({ mic: z.boolean().nullish(), call: z.boolean().nullish() });
const liveSchema = z.object({
  mode: z.literal('live'),
  id: z.string(),
  title: z.string().nullish(),
  secs: z.number(),
  paused: z.boolean(),
  mic: z.boolean(),
  call: z.boolean(),
  hears: hearsSchema,
  host: z.string().optional(),
  recorder: z.boolean().optional(),
  trouble: z.string().nullish(),
  lines: z.array(z.object({ who: z.string(), text: z.string() })),
});
export type NotchLiveMeeting = z.infer<typeof liveSchema>;

const callSchema = z.object({ mode: z.literal('ask'), app: z.string(), title: z.string().nullish() });
export type NotchCall = z.infer<typeof callSchema>;

const writtenSchema = z.object({
  mode: z.literal('done'),
  id: z.string(),
  title: z.string(),
  decisions: z.number(),
  yours: z.number(),
  theirs: z.number(),
  offer: z.object({ todo: z.string(), botId: z.string(), bot: z.string(), task: z.string() }).nullish(),
});
export type NotchWrittenNotes = z.infer<typeof writtenSchema>;

const notchMeetingSchema = z.discriminatedUnion('mode', [
  liveSchema,
  callSchema,
  writtenSchema,
  z.object({ mode: z.literal('writing') }),
]);
export type NotchMeeting = z.infer<typeof notchMeetingSchema>;

export const notchNewsSchema = z.object({
  main: z.string().nullish(),
  bots: z.array(botSchema),
  working: z.array(workingBotSchema),
  ready: z.array(readyItemSchema),
  unread: z.number().nullish(),
  pending: z.array(pendingItemSchema),
  plan: z.object({ percent: z.number().nullish(), out: z.unknown().optional() }),
  next: z.object({ at: z.number(), name: z.string(), botId: z.string() }).nullish(),
  language: z.string().nullish(),
  talk: talkNewsSchema.nullish(),
  mac: macJobSchema.nullish(),
  day: notchDaySchema.nullish(),
  meet: notchMeetingSchema.nullish(),
});
export type NotchNews = z.infer<typeof notchNewsSchema>;

const alertSchema = z.object({
  ts: z.number(),
  kind: z.string().nullish(),
  botId: z.string().nullish(),
  botName: z.string().nullish(),
  title: z.string().nullish(),
  message: z.string().nullish(),
  about: z.string().nullish(),
  page: z.string().nullish(),
  item: z.string().nullish(),
  from: z.string().nullish(),
  to: z.string().nullish(),
});
export type NotchAlert = z.infer<typeof alertSchema>;
export const alertsSchema = z.object({ alerts: z.array(alertSchema), unread: z.number().nullish() });
