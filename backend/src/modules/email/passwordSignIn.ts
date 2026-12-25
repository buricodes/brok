import dns from 'node:dns/promises';
import type { StatusObject } from 'imapflow';
import { withImap } from './imap.ts';
import { remember } from './remember.ts';
import { writePassword } from './repository.ts';
import type { Credentials, ImapFault, MailServer, Provider } from './types.ts';

const IMAP_PORT = 993;

async function incomingServers(domain: string, given: string): Promise<MailServer[]> {
  if (given) {
    const [host, port] = given.split(':') as [string, string?];
    return [[host, Number(port) || IMAP_PORT]];
  }
  const announced = await dns.resolveSrv(`_imaps._tcp.${domain}`).catch(() => []);
  return [
    ...announced.filter(({ name }) => name && name !== '.').map(({ name, port }): MailServer => [name, port]),
    [`imap.${domain}`, IMAP_PORT],
    [`mail.${domain}`, IMAP_PORT],
  ];
}

const saysWrongPassword = (fault: ImapFault) =>
  fault.authenticationFailed || /auth|login|credentials/i.test(fault.responseText || fault.message);

async function countInbox(address: string, [host, port]: MailServer, password: string) {
  const status = await withImap(
    { address, host, port },
    client => client.status('INBOX', { messages: true, unseen: true }),
    password,
  );
  return status as StatusObject;
}

function cleanPassword(given: unknown, provider: Provider) {
  const text = String(given || '');
  const password = provider.squash ? text.replace(/\s+/g, '') : text.trim();
  if (!password) throw new Error('Paste the password into the box first.');
  return password;
}

export async function connectWithPassword(address: string, provider: Provider, credentials: Credentials) {
  const password = cleanPassword(credentials.password, provider);
  const givenServer = String(credentials.server || '').trim();
  const servers = provider.imap
    ? [provider.imap]
    : await incomingServers(address.split('@')[1]!, givenServer);
  for (const server of servers) {
    let inbox;
    try {
      inbox = await countInbox(address, server, password);
    } catch (error) {
      if (saysWrongPassword(error as ImapFault)) throw new Error(provider.refused);
      continue;
    }
    const [host, port] = server;
    writePassword(address, password);
    remember({ address, provider: provider.name, route: 'imap', host, port });
    return `Connected ${address} (${provider.name}). The password is in the macOS Keychain, never shown to any bot. Inbox: ${inbox.messages} emails, ${inbox.unseen} unread.`;
  }
  throw new Error(
    `Could not reach a mail server for ${address}. Ask the user for the incoming (IMAP) server name from their provider's help pages, or connect it through Apple Mail (via "apple_mail").`,
  );
}
