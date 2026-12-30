import { z } from 'zod';
import { anything, maybeNumber } from '../lib/read.ts';

const number = z.number();
const words = z.string().default('');
const agreed = z.array(z.string()).default([]);
const spot = { x: number, y: number };

export const markSchema = z.looseObject({
  kind: z.string().optional(),
  x: maybeNumber,
  y: maybeNumber,
  w: maybeNumber,
  h: maybeNumber,
});
export type Mark = z.output<typeof markSchema>;

export const beginSchema = z.object({
  speed: anything,
  goal: words,
  lastApp: words,
  isFollowUp: z.boolean().default(false),
});
export const wakeSchema = z.object({ lastApp: words });
export const endSchema = z.object({ done: z.boolean().default(false) });
export const waitingSchema = z.object({ on: z.boolean().default(false) });
export const seeSchema = z.object({
  patienceMs: z.number().default(700),
  changed: z.boolean().default(false),
});
export const liveSchema = z.object({ n: maybeNumber, x: maybeNumber, y: maybeNumber });
export const teachSchema = z.object({ ...spot, w: number, h: number, label: words });
export const shotSchema = z.object({
  region: z.object({ ...spot, w: number, h: number }).optional(),
});
export const quietSchema = z.object({ ms: maybeNumber, maxMs: maybeNumber, moves: z.boolean().optional() });
export const drawSchema = z.object({
  marks: z.array(markSchema).default([]),
  replace: z.boolean().default(false),
});
export const cardSchema = z.object({ card: z.looseObject({ title: anything }).nullish() });

export const actSchema = z.looseObject({ kind: z.string(), pid: maybeNumber });

export const clickSchema = z.object({
  ...spot,
  count: anything.default(1),
  right: anything.default(false),
  agreed,
});
export const pressSchema = z.object({
  n: number,
  role: z.string().optional(),
  count: anything.default(1),
  right: anything.default(false),
  label: words,
  agreed,
  place: z.string().optional(),
});
export const focusSchema = z.object({ n: number, label: words, agreed });
export const dragSchema = z.object({ ...spot, toX: number, toY: number, agreed });
export const openSchema = z.object({ target: z.string(), app: words });
export const placeSchema = z.object({
  app: words,
  screen: z.enum(['macbook', 'left', 'middle', 'right', 'free']).catch('free'),
  fill: z.boolean().catch(false),
});
export const quitSchema = z.object({ app: words });
export const findSchema = z.object({ text: z.string() });
export const typeSchema = z.object({
  text: z.string(),
  replace: anything,
  n: z.number().nullish(),
  html: z.string().optional(),
});
export const keySchema = z.object({ keys: z.string(), ms: maybeNumber, x: maybeNumber, y: maybeNumber });
export type Pressing = z.output<typeof keySchema>;
export const scrollSchema = z.object({ ...spot, dy: maybeNumber });
export const menuSchema = z.object({ path: z.array(z.string()) });
export const pointSchema = z.object({ ...spot, label: words });
export const waitSchema = z.object({ ms: anything });

export type Click = z.output<typeof clickSchema>;
export type Press = z.output<typeof pressSchema>;
export type Focus = z.output<typeof focusSchema>;
export type Drag = z.output<typeof dragSchema>;
export type Typing = z.output<typeof typeSchema>;
export type Opening = z.output<typeof openSchema>;
export type Placing = z.output<typeof placeSchema>;
export type Quitting = z.output<typeof quitSchema>;
export type Scroll = z.output<typeof scrollSchema>;
