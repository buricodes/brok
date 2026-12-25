export interface MailFile {
  path: string;
  name: string;
  size: number;
}

export type MailStatus = 'edit' | 'wait' | 'sending' | 'keeping' | 'sent' | 'kept' | 'unsure';

export interface MailWords {
  to: string;
  cc: string;
  subject: string;
  body: string;
}

export interface Mail extends MailWords {
  id: string;
  from: string;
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
