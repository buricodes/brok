import { z } from 'zod';
import { suggestedBotSchema } from '@shared/helpers.ts';
import type { WelcomeState } from './state.ts';

const NAME = 'brok.welcome';

const keptWeekSchema = z
  .object({
    text: z.string(),
    picked: z.array(z.string()),
    off: z.array(z.string()),
    list: z.array(suggestedBotSchema).nullable(),
    asked: z.string(),
    on: z.record(z.string(), z.boolean()),
    open: z.string(),
    added: z.array(z.string()),
    offered: z.array(z.string()),
  })
  .partial();

const keptPlaceSchema = z
  .object({
    scr: z.string(),
    t: z.number(),
    week: keptWeekSchema,
    item: z.string(),
    meet: z.boolean(),
  })
  .partial();

export type KeptPlace = z.infer<typeof keptPlaceSchema>;

export function readPlace(): KeptPlace | undefined {
  try {
    return keptPlaceSchema.parse(JSON.parse(localStorage.getItem(NAME) ?? 'null'));
  } catch {
    return undefined;
  }
}

export function keepPlace({ welcome, screen, stop, week, item, wantsInterview }: WelcomeState) {
  if (welcome.welcomed) return;
  const { text, picked, off, list, asked, on, open, added, offered } = week;
  const place = {
    scr: screen,
    t: stop,
    week: { text, picked, off, list, asked, on, open, added, offered },
    item,
    meet: wantsInterview,
  };
  localStorage.setItem(NAME, JSON.stringify(place));
}

export const forgetPlace = () => localStorage.removeItem(NAME);
