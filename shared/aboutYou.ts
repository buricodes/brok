import { z } from 'zod';

const LONGEST_LABEL = 40;
const LONGEST_VALUE = 300;

const aboutLineSchema = z.object({
  id: z.string(),
  label: z.string(),
  value: z.string(),
  bots: z.array(z.string()),
});
export type AboutLine = z.infer<typeof aboutLineSchema>;

export const aboutYouSchema = z.object({
  lines: z.array(aboutLineSchema),
  hasContacts: z.boolean(),
  added: z.number().optional(),
});
export type AboutYou = z.infer<typeof aboutYouSchema>;

export const saveLineSchema = z.object({
  id: z.string().min(1),
  label: z.string().max(LONGEST_LABEL).optional(),
  value: z.string().max(LONGEST_VALUE).optional(),
});
export const allowLineSchema = z.object({
  id: z.string().min(1),
  bot: z.string().min(1),
  isAllowed: z.boolean(),
});
export const oneLineSchema = z.object({ id: z.string().min(1) });
export const LONGEST = { label: LONGEST_LABEL, value: LONGEST_VALUE };
