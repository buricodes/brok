import { mascotGet, mascotPost } from '../../lib/notchLink.ts';
import type {
  AppleMailAccount,
  AppleMailEmail,
  AppleMailList,
  NotchOptions,
  PreparedMail,
  RecentEmail,
  RecentQuery,
} from './types.ts';

const DRAFT_MS = 60_000;
const DISK_ACCESS = {
  forbidden:
    'Full Disk Access is needed to read Apple Mail. Ask the user to switch on "Brok" in System Settings > Privacy & Security > Full Disk Access (the pane has been opened for them), then try again.',
} as NotchOptions;
const MAIL_CONTROL = {
  forbidden:
    'Brok needs permission to control Mail. Allow it when macOS asks, or switch on Mail for “Brok” in System Settings, Privacy & Security, Automation.',
  timeoutMs: DRAFT_MS,
} as NotchOptions;

export async function findInAppleMail(address: string) {
  const answer = await mascotGet('/mail?stats=1', DISK_ACCESS);
  const { accounts } = (await answer.json()) as AppleMailList;
  return accounts?.find(account => account.addresses.includes(address));
}

export async function recentFromAppleMail(
  { address, mailId }: AppleMailAccount,
  { hours, unreadOnly, limit }: RecentQuery,
): Promise<RecentEmail[]> {
  const query = `account=${encodeURIComponent(mailId)}&hours=${hours}&limit=${limit}`;
  const answer = await mascotGet(`/mail?${query}`, DISK_ACCESS);
  return ((await answer.json()) as AppleMailEmail[])
    .filter(email => !unreadOnly || email.unread)
    .map(email => ({ ...email, id: `${address}:m${email.id}` }));
}

export async function sourceFromAppleMail(key: string) {
  const id = encodeURIComponent(key.replace(/^m/, ''));
  const answer = await mascotGet(`/mail/message?id=${id}`, DISK_ACCESS);
  return Buffer.from(await answer.arrayBuffer());
}

export const writeInAppleMail = (mail: PreparedMail, subject: string, send: boolean) =>
  mascotPost(
    '/mail/draft',
    {
      from: mail.from,
      to: mail.to,
      cc: mail.cc,
      subject,
      body: mail.body,
      files: (mail.files || []).map(file => file.path),
      send,
    },
    MAIL_CONTROL,
  );
