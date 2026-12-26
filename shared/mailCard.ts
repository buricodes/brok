import { z } from 'zod';

export const toneSchema = z.enum(['shorter', 'warmer', 'formal']);
export type Tone = z.infer<typeof toneSchema>;

const oneMail = { agentId: z.string(), id: z.string(), rev: z.number().optional() };
export const mailWordsSchema = z.object({
  to: z.string(),
  cc: z.string(),
  bcc: z.string(),
  subject: z.string(),
  body: z.string(),
  signature: z.string(),
});
export type MailWords = z.infer<typeof mailWordsSchema>;

export const mailToneSchema = mailWordsSchema.partial().extend({ ...oneMail, tone: toneSchema.nullable() });
export const mailFromSchema = mailWordsSchema.partial().extend({ ...oneMail, from: z.string() });
export const mailAccountsSchema = z.object({ addresses: z.array(z.string()) });

export interface MailFile {
  path: string;
  name: string;
  size: number;
}

export type MailStatus = 'edit' | 'wait' | 'sending' | 'keeping' | 'sent' | 'kept' | 'unsure';

export interface Mail extends Omit<MailWords, 'bcc' | 'signature'> {
  id: string;
  from: string;
  bcc?: string;
  signature?: string;
  tone?: Tone;
  original?: string;
  status: MailStatus;
  rev: number;
  files: MailFile[];
  ref?: unknown;
  fault?: string;
  sendAt?: number;
  waitMs?: number;
  sentAt?: number;
  refused?: string[];
  where?: string;
}
