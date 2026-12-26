import { z } from 'zod';

export const THEMES = ['night', 'slate', 'pine', 'paper', 'snow'] as const;
export const ACCENTS = ['pink', 'orange', 'yellow', 'green', 'blue', 'violet', 'grey'] as const;
export const BUBBLES = ['quiet', 'pink', 'blue', 'green', 'violet', 'orange'] as const;
export const LETTERS = ['system', 'round', 'book', 'typewriter'] as const;
export const SIZES = { min: 13, max: 20 };

export type Theme = (typeof THEMES)[number];
export type Accent = (typeof ACCENTS)[number];
export type Bubble = (typeof BUBBLES)[number];
export type Letters = (typeof LETTERS)[number];

export const lookSchema = z.object({
  theme: z.enum(THEMES).catch('night'),
  accent: z.enum(ACCENTS).catch('pink'),
  bubble: z.enum(BUBBLES).catch('quiet'),
  letters: z.enum(LETTERS).catch('system'),
  size: z.int().min(SIZES.min).max(SIZES.max).catch(15),
});
export type Look = z.infer<typeof lookSchema>;
export const START_LOOK: Look = lookSchema.parse({});

export const isLight = (theme: Theme) => theme === 'paper' || theme === 'snow';
