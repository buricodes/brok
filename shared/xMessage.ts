import { z } from 'zod';

export const messageToneSchema = z.enum(['shorter', 'mine', 'friendlier']);
export type MessageTone = z.infer<typeof messageToneSchema>;

export const messageCardSchema = z.object({
  agentId: z.string(),
  id: z.string(),
  rev: z.number(),
  text: z.string().max(10_000).optional(),
});
export type MessageCardRequest = z.infer<typeof messageCardSchema>;
export const messageRewriteSchema = messageCardSchema.extend({ tone: messageToneSchema.nullable() });
export type MessageRewrite = z.infer<typeof messageRewriteSchema>;

export type XMessageStatus = 'edit' | 'wait' | 'sending' | 'sent' | 'unsure';
export interface XMessage {
  id: string;
  handle: string;
  name: string;
  picture?: string;
  theirs: string[];
  text: string;
  original?: string;
  tone?: MessageTone;
  status: XMessageStatus;
  rev: number;
  fault?: { why: string; text: string } | null;
  sendAt?: number;
  isQueued?: boolean;
  waitMs?: number;
  isPressed?: boolean;
  sentAt?: number;
}
