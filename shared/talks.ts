import { z } from 'zod';

export const LANGUAGES = ['en', 'de', 'es', 'fr', 'it', 'nl', 'ja'] as const;

const lineSchema = z.object({
  who: z.enum(['you', 'brok']),
  text: z.string().trim().min(1).max(4000),
  at: z.number(),
});
export type TalkLine = z.infer<typeof lineSchema>;

export const endedTalkSchema = z.object({
  id: z.string().regex(/^talk_\w+$/),
  startedAt: z.number(),
  endedAt: z.number(),
  lines: z.array(lineSchema).min(1).max(400),
});
export type EndedTalk = z.infer<typeof endedTalkSchema>;

const foundThingSchema = z.object({ name: z.string(), picture: z.string() });
export type FoundThing = z.infer<typeof foundThingSchema>;

const lookupSchema = z.object({ id: z.string(), title: z.string(), step: z.string() });

export const talkNewsSchema = z.object({
  language: z.string(),
  changed: z.object({ id: z.number(), text: z.string() }).nullish(),
  lookups: z.array(lookupSchema),
  found: z.array(foundThingSchema),
});
export type TalkNews = z.infer<typeof talkNewsSchema>;

export interface TalkMoment {
  line: number;
  text: string;
  more?: string;
  picture?: string;
}
export interface TalkJob {
  id: string;
  title: string;
  state: 'working' | 'done' | 'failed';
  row?: string;
}
export interface TalkNote extends EndedTalk {
  moments: TalkMoment[];
  jobs: TalkJob[];
  answer?: string;
  opensAt?: number;
}
