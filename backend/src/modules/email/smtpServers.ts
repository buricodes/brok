import dns from 'node:dns/promises';
import type { ImapAccount, MailServer } from './types.ts';

export const TLS_PORT = 465;
const START_TLS_PORT = 587;
const ICLOUD = 'smtp.mail.me.com';
const KNOWN: Record<string, string> = {
  'imap.gmail.com': 'smtp.gmail.com',
  'imap.mail.me.com': ICLOUD,
  'imap.mail.yahoo.com': 'smtp.mail.yahoo.com',
  'imap.aol.com': 'smtp.aol.com',
  'imap.fastmail.com': 'smtp.fastmail.com',
};

const mainDomain = (host: string) => host.toLowerCase().split('.').slice(-2).join('.');

async function announcedServers(domain: string, incomingHost: string) {
  const services = ['_submissions._tcp', '_submission._tcp'];
  const lookUp = (service: string) => dns.resolveSrv(`${service}.${domain}`).catch(() => []);
  const answers = (await Promise.all(services.map(lookUp))).flat();
  const own = new Set([mainDomain(domain), mainDomain(incomingHost)]);
  return answers
    .filter(({ name }) => name && own.has(mainDomain(name)))
    .map(({ name, port }): MailServer => [name, port]);
}

function likelyServers(domain: string, incomingHost: string) {
  const sibling = /^imap/.test(incomingHost) ? incomingHost.replace(/^imap/, 'smtp') : '';
  const hosts = [sibling, incomingHost, `smtp.${domain}`, `mail.${domain}`].filter(Boolean);
  return [...new Set(hosts)].flatMap((host): MailServer[] => [
    [host, TLS_PORT],
    [host, START_TLS_PORT],
  ]);
}

export async function outgoingServers({ address, host, smtp }: ImapAccount): Promise<MailServer[]> {
  if (smtp) return [smtp];
  const known = KNOWN[host];
  if (known) return [[known, known === ICLOUD ? START_TLS_PORT : TLS_PORT]];
  const domain = address.split('@')[1]!;
  return [...(await announcedServers(domain, host)), ...likelyServers(domain, host)];
}
