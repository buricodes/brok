import { z } from 'zod';

const LONGEST_KEY = 120;
const LONGEST_PATH = 300;
const LONGEST_TEXT = 90;
const LONGEST_TAG = 20;

const words = z.coerce.string();
const upTo = (longest: number) => words.transform(text => text.slice(0, longest));
const boxSchema = z.object({ x: z.number(), y: z.number(), w: z.number(), h: z.number() });
const pickedSchema = z.object({
  path: upTo(LONGEST_PATH),
  text: upTo(LONGEST_TEXT),
  tag: upTo(LONGEST_TAG),
  box: boxSchema,
});

export const frameMessageSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('ready') }),
  z.object({ type: z.literal('scroll'), y: z.number() }),
  z.object({ type: z.literal('refresh') }),
  z.object({ type: z.literal('save'), key: upTo(LONGEST_KEY), value: z.unknown() }),
  z.object({ type: z.literal('error'), text: words }),
  z.object({ type: z.literal('esc') }),
  z.object({ type: z.literal('ask'), text: words }),
  z.object({ type: z.literal('link'), url: words }),
  pickedSchema.extend({ type: z.literal('pick') }),
]);
export type FrameMessage = z.infer<typeof frameMessageSchema>;
export type Picked = z.infer<typeof pickedSchema>;

export type MessageToFrame =
  | { type: 'data'; data: unknown }
  | { type: 'mode'; on: boolean }
  | { type: 'pin'; no: number }
  | { type: 'pins'; keep: number[] }
  | { type: 'top'; y: number }
  | { type: 'light'; on: boolean };
