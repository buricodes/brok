import { z } from 'zod';

export const LONGEST_QUESTION = 400;
export const MOST_TURNS = 6;
const LARGEST_PICTURE = 6_000_000;
const LARGEST_SAVED = 30_000_000;

const share = z.number().min(0).max(1);
const turnSchema = z.object({ question: z.string(), answer: z.string() });
const photoSpotSchema = z.object({ x: share, y: share, size: share });

export const askPhotoSchema = z.object({
  picture: z.string().startsWith('data:image/jpeg;base64,').max(LARGEST_PICTURE),
  question: z.string().trim().min(1).max(LONGEST_QUESTION),
  at: z.object({ x: share, y: share }).optional(),
  before: z.array(turnSchema).max(MOST_TURNS),
});
export const savePhotoSchema = z.object({
  picture: z.string().startsWith('data:image/').max(LARGEST_SAVED),
  name: z.string(),
});
export const photoAnswerSchema = z.object({
  answer: z.string(),
  spot: photoSpotSchema.optional(),
  next: z.array(z.string()),
});

export type AskPhoto = z.infer<typeof askPhotoSchema>;
export type SavePhoto = z.infer<typeof savePhotoSchema>;
export type PhotoAnswer = z.infer<typeof photoAnswerSchema>;
export type PhotoSpot = z.infer<typeof photoSpotSchema>;
export type PhotoTurn = z.infer<typeof turnSchema>;
