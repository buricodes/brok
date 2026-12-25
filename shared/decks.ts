import { z } from 'zod';

export const DECK_LOOKS = ['calm', 'magazine', 'night'] as const;
export const deckLookSchema = z.enum(DECK_LOOKS);
export type DeckLook = z.infer<typeof deckLookSchema>;

const tableSchema = z.object({
  head: z.array(z.string()),
  rows: z.array(z.array(z.string())),
  mark: z.number().optional(),
});
const barsSchema = z.object({
  labels: z.array(z.string()),
  values: z.array(z.number()),
  unit: z.string(),
  mark: z.number().optional(),
});

export const slideSchema = z.object({
  title: z.string().optional(),
  text: z.string().optional(),
  quote: z.string().optional(),
  cover: z.boolean().optional(),
  points: z.array(z.string()).optional(),
  table: tableSchema.optional(),
  bars: barsSchema.optional(),
  picture: z.string().optional(),
  alt: z.string().optional(),
  note: z.string().optional(),
});
export type SlideContent = z.infer<typeof slideSchema>;
export type SlideTable = z.infer<typeof tableSchema>;
export type SlideBars = z.infer<typeof barsSchema>;

export const deckSchema = z.object({ slides: z.array(slideSchema), look: deckLookSchema, v: z.number() });
export type Deck = z.infer<typeof deckSchema>;
