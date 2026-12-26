import { z } from 'zod';

export const meetingKindSchema = z.enum(['meeting', 'one', 'interview']);
export type MeetingKind = z.infer<typeof meetingKindSchema>;

export const seatSchema = z.enum(['me', 'listen', 'away']);
export type Seat = z.infer<typeof seatSchema>;
const visitStateSchema = z.enum(['joining', 'waiting', 'in', 'answering', 'leaving']);
export type VisitState = z.infer<typeof visitStateSchema>;

const visitSchema = z.object({
  key: z.string(),
  title: z.string(),
  state: visitStateSchema,
  mayAnswer: z.boolean(),
});
export type MeetingVisit = z.infer<typeof visitSchema>;

const todayMeetingSchema = z.object({
  key: z.string(),
  title: z.string(),
  start: z.number(),
  end: z.number(),
  who: z.array(z.string()),
  hasLink: z.boolean(),
  seat: seatSchema,
  say: z.string(),
  state: z.enum(['', 'left', ...visitStateSchema.options]),
  why: z.string(),
});
export type TodayMeeting = z.infer<typeof todayMeetingSchema>;
export const seatTakenSchema = z.object({ today: z.array(todayMeetingSchema) });

const spokenLineSchema = z.object({
  key: z.string(),
  at: z.number(),
  end: z.number(),
  text: z.string(),
  who: z.string(),
});
export type SpokenLine = z.infer<typeof spokenLineSchema>;

const hearsSchema = z.object({ mic: z.boolean().nullable(), call: z.boolean().nullable() });

export const liveMeetingSchema = z.looseObject({
  id: z.string(),
  title: z.string(),
  kind: meetingKindSchema,
  secs: z.number(),
  marks: z.array(z.number()),
  pad: z.string(),
  paused: z.boolean(),
  mic: z.boolean(),
  call: z.boolean(),
  hears: hearsSchema,
  host: z.string(),
  visit: visitSchema.nullable().default(null),
  trouble: z.string(),
  from: z.number(),
  lines: z.array(spokenLineSchema),
});
export type LiveMeeting = z.infer<typeof liveMeetingSchema>;
export const startedMeetingSchema = z.object({ id: z.string(), live: liveMeetingSchema });

const meetingLineSchema = z.object({
  id: z.string(),
  title: z.string(),
  at: z.number(),
  secs: z.number(),
  state: z.enum(['live', 'writing', 'done', 'failed']),
  line: z.string(),
});
export type MeetingLine = z.infer<typeof meetingLineSchema>;

const promiseSchema = z.object({
  id: z.string(),
  task: z.string(),
  who: z.string(),
  when: z.string(),
  at: z.number(),
  bot: z.string(),
  given: z.string(),
  done: z.boolean(),
});
export type MeetingPromise = z.infer<typeof promiseSchema>;

const openPromiseSchema = promiseSchema.extend({ meet: z.string(), title: z.string(), day: z.number() });
export type OpenPromise = z.infer<typeof openPromiseSchema>;

const nextMeetingSchema = z.object({
  title: z.string(),
  start: z.number(),
  end: z.number(),
  who: z.array(z.string()),
  where: z.string(),
  brief: z.object({ last: z.string(), open: z.string(), ready: z.string() }).nullable(),
});
export type NextMeeting = z.infer<typeof nextMeetingSchema>;

export const meetingSettingsSchema = z.object({
  auto: z.boolean(),
  keepAudio: z.boolean(),
  calendar: z.boolean(),
  canHear: z.boolean(),
  mac: z.boolean(),
});
export type MeetingSettings = z.infer<typeof meetingSettingsSchema>;

export const meetingsHomeSchema = z.object({
  live: liveMeetingSchema.nullable(),
  list: z.array(meetingLineSchema),
  todo: z.array(openPromiseSchema),
  next: nextMeetingSchema.nullable(),
  today: z.array(todayMeetingSchema),
  visit: visitSchema.nullable(),
  settings: meetingSettingsSchema,
});
export type MeetingsHome = z.infer<typeof meetingsHomeSchema>;

const noteRowSchema = z.object({
  mine: z.number().nullable(),
  text: z.string(),
  at: z.number(),
  todo: z.string().optional(),
});
export type NoteRow = z.infer<typeof noteRowSchema>;

const noteSectionSchema = z.object({ key: z.string(), title: z.string(), rows: z.array(noteRowSchema) });
export type NoteSection = z.infer<typeof noteSectionSchema>;

export const followUpSchema = z.object({ to: z.string(), subject: z.string(), body: z.string() });
export type FollowUp = z.infer<typeof followUpSchema>;
export const draftedFollowUpSchema = z.object({ mail: followUpSchema });

export const meetingSchema = meetingLineSchema.extend({
  people: z.record(z.string(), z.string()),
  mine: z.array(z.string()),
  notes: z.object({ sections: z.array(noteSectionSchema), todo: z.array(promiseSchema) }).nullable(),
  fault: z.string(),
  mail: followUpSchema.nullable(),
  audio: z.boolean(),
  missing: z.boolean(),
  lines: z.array(spokenLineSchema),
});
export type Meeting = z.infer<typeof meetingSchema>;

export const meetingAnswerSchema = z.object({
  answer: z.string(),
  refs: z.array(z.object({ id: z.string(), title: z.string(), when: z.string(), at: z.number() })),
});
export type MeetingAnswer = z.infer<typeof meetingAnswerSchema>;

export const caughtUpSchema = z.object({ text: z.string() });
export const givenSchema = z.object({ bot: z.string() });
