import { z } from 'zod';

export interface Bill {
  sender: string;
  address: string;
  what: string;
  amount: number;
  currency: string;
  due?: string;
  file?: string;
  isUnproven?: boolean;
}
export interface Bills {
  title: string;
  list: Bill[];
}

export type MailPlace = 'spam' | 'inbox';
export interface RealMail {
  email: string;
  messageId: string;
  sender: string;
  address: string;
  at: number;
  subject: string;
  why: string;
  place: MailPlace;
}
export interface SpamFinds {
  lines: { subject: string; email?: string }[];
  real: RealMail[];
  isLeft?: boolean;
  weekly?: 'yes' | 'no' | 'already';
}

const oneCard = { agentId: z.string(), id: z.string() };
export const cardSchema = z.object(oneCard);
export const moveMailSchema = z.object({
  ...oneCard,
  emails: z.array(z.string()).min(1),
  place: z.enum(['spam', 'inbox']),
});
export const weeklySpamSchema = z.object({ ...oneCard, isWanted: z.boolean() });
