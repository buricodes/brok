import { ImapFlow } from 'imapflow';
import { readPassword } from './repository.ts';
import type { ImapDoor, ImapFault, ImapJob } from './types.ts';

const PLAIN_PORT = 143;
const CONNECT_MS = 10_000;
const SILENCE_MS = 60_000;
const SENT_NAME = /^sent( (messages|items|mail))?$/i;
const DRAFTS_NAME = /^drafts$/i;
const SPAM_NAME = /^(junk|spam|bulk)( (e-?mail|mail))?$/i;

export async function withImap<Result>(
  { address, host, port }: ImapDoor,
  job: ImapJob<Result>,
  password?: string,
): Promise<Result> {
  const client = new ImapFlow({
    host,
    port,
    secure: port !== PLAIN_PORT,
    logger: false,
    auth: { user: address, pass: password ?? readPassword(address) },
    connectionTimeout: CONNECT_MS,
    greetingTimeout: CONNECT_MS,
    socketTimeout: SILENCE_MS,
  });
  client.on('error', () => {});
  await client.connect();
  try {
    return await job(client);
  } finally {
    await client.logout().catch(() => client.close());
  }
}

export async function withFolder<Result>(
  client: ImapFlow,
  folder: string,
  job: () => Promise<Result>,
  options?: { readOnly: boolean },
): Promise<Result> {
  const lock = await client.getMailboxLock(folder, options);
  try {
    return await job();
  } finally {
    lock.release();
  }
}

export const withInbox = <Result>(door: ImapDoor, job: ImapJob<Result>) =>
  withImap(door, client => withFolder(client, 'INBOX', () => job(client), { readOnly: true }));

async function folderFor(client: ImapFlow, use: string, name: RegExp) {
  const folders = await client.list();
  return folders.find(folder => folder.specialUse === use) || folders.find(folder => name.test(folder.name));
}
export const sentFolder = (client: ImapFlow) => folderFor(client, '\\Sent', SENT_NAME);
export const draftsFolder = (client: ImapFlow) => folderFor(client, '\\Drafts', DRAFTS_NAME);

export const spamFolder = (client: ImapFlow) => folderFor(client, '\\Junk', SPAM_NAME);

export const withSpam = <Result>(door: ImapDoor, job: ImapJob<Result>) =>
  withImap(door, async client => {
    const folder = await spamFolder(client);
    if (!folder) throw new Error('No spam folder found on this account.');
    return withFolder(client, folder.path, () => job(client), { readOnly: true });
  });

export const passwordRefused = (error: unknown) => !!(error as ImapFault | null)?.authenticationFailed;
