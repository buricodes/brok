import { z } from 'zod';

export const REACTIONS = [
  { emoji: '👍', name: 'Good' },
  { emoji: '❤️', name: 'Love it' },
  { emoji: '😂', name: 'Funny' },
  { emoji: '🎉', name: 'Well done' },
  { emoji: '👀', name: 'Looking into it' },
  { emoji: '👎', name: 'Not good' },
] as const;
const REASONS = ['Too long', 'Not what I asked', 'Out of date'] as const;

const emojiSchema = z.enum(REACTIONS.map(({ emoji }) => emoji));
const reasonSchema = z.enum(REASONS);
export type Emoji = z.infer<typeof emojiSchema>;
export type Reason = z.infer<typeof reasonSchema>;

export const LIKE: Emoji = '👍';
export const DISLIKE: Emoji = '👎';
export const DISLIKE_REASONS: readonly Reason[] = REASONS;
const PLEASED = new Set<Emoji>([LIKE, '❤️', '🎉']);
export const isPleased = (emoji: Emoji) => PLEASED.has(emoji);

export const reactionInputSchema = z.object({
  agentId: z.string(),
  rowId: z.string(),
  emoji: emojiSchema.nullable(),
  reason: reasonSchema.optional(),
});

export interface MessageReaction {
  emoji: Emoji;
  reason?: Reason;
}
