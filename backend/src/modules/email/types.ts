import type { ImapFlow } from 'imapflow';

export type MailServer = [host: string, port: number];

export interface Provider {
  name: string;
  imap?: MailServer;
  page?: string;
  squash?: boolean;
  steps?: string[];
  refused?: string;
  askHost?: boolean;
  route?: 'mail';
  mailKind?: string;
  why?: string;
}

interface ConnectedAccount {
  address: string;
  provider: string;
  connectedAt: number;
}
export interface ImapAccount extends ConnectedAccount {
  route: 'imap';
  host: string;
  port: number;
  smtp?: MailServer;
}
export interface AppleMailAccount extends ConnectedAccount {
  route: 'mail';
  mailId: string;
}
export type EmailAccount = ImapAccount | AppleMailAccount;
export type NewAccount = Omit<ImapAccount, 'connectedAt'> | Omit<AppleMailAccount, 'connectedAt'>;

export type ImapDoor = Pick<ImapAccount, 'address' | 'host' | 'port'>;
export type ImapJob<Result> = (client: ImapFlow) => Promise<Result>;

export interface Credentials {
  password?: unknown;
  server?: unknown;
}

export interface RecentQuery {
  hours: number;
  unreadOnly: boolean;
  limit: number;
}
export interface RecentEmail {
  id: string;
  at: Date | string;
  from?: string;
  subject: string;
  unread: boolean;
  snippet: string;
  file?: boolean;
}

export interface NotchOptions {
  forbidden: string;
  timeoutMs?: number;
}
export interface AppleMailList {
  accounts?: { id: string; addresses: string[] }[];
}
export type AppleMailEmail = Omit<RecentEmail, 'id'> & { id: number };

export interface MailFile {
  path: string;
  name: string;
  size: number;
}
export interface MailThread {
  inReplyTo: string;
  references: string[];
}
export interface PreparedMail {
  from: string;
  to: string;
  cc: string;
  subject: string;
  body: string;
  files: MailFile[];
  ref: MailThread | null;
  messageId?: string;
}

export interface DraftRequest {
  account?: string;
  to?: string;
  cc?: string;
  subject?: string;
  body?: string;
  reply_to?: string;
}
export interface ReadRequest {
  account?: string;
  hours?: unknown;
  unread_only?: unknown;
  limit?: unknown;
}

export type ImapFault = Error & { authenticationFailed?: boolean; responseText?: string };
export type SmtpFault = Error & { code?: string; responseCode?: number; response?: string; command?: string };

export type MailCardStatus = 'edit' | 'wait' | 'sending' | 'sent' | 'unsure' | 'keeping' | 'kept';
export interface CardMail extends PreparedMail {
  id: string;
  status: MailCardStatus;
  fault: string;
  messageId: string;
  rev: number;
  sendAt?: number;
  waitMs?: number;
  sentAt?: number;
  refused?: string[];
  where?: string;
}
export interface CardRequest extends DraftRequest {
  files?: unknown;
  change?: unknown;
}
export interface CardAction {
  agentId: string;
  id: string;
  to?: unknown;
  cc?: unknown;
  subject?: unknown;
  body?: unknown;
}
export interface FileAction extends CardAction {
  path?: unknown;
  name?: string;
}
