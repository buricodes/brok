import dns from 'node:dns';
import net from 'node:net';
import { Fault } from './fault.ts';

type LookedUp = (error: Error) => void;

const LOCAL_ALLOWED = !!process.env.BROK_WATCH_LOCAL;
const LOCAL_NAME = /\.(local|localhost|internal|lan|home)$/i;
const HAS_SCHEME = /^[a-z][a-z0-9+.-]*:/i;
const HOST_AND_PORT = /^[\w.-]+:\d+(\/|$)/;
const PRIVATE_IPV4 = [
  ['0.0.0.0', 8],
  ['10.0.0.0', 8],
  ['100.64.0.0', 10],
  ['127.0.0.0', 8],
  ['169.254.0.0', 16],
  ['172.16.0.0', 12],
  ['192.0.0.0', 24],
  ['192.168.0.0', 16],
  ['198.18.0.0', 15],
  ['224.0.0.0', 3],
] as const;
const PRIVATE_IPV6 = [
  ['::', 127],
  ['fc00::', 7],
  ['fe80::', 10],
  ['ff00::', 8],
  ['64:ff9b::', 96],
  ['2002::', 16],
] as const;

const privateRanges = new net.BlockList();
for (const [start, bits] of PRIVATE_IPV4) privateRanges.addSubnet(start, bits, 'ipv4');
for (const [start, bits] of PRIVATE_IPV6) privateRanges.addSubnet(start, bits, 'ipv6');

let isRefusedSite: (host: string) => boolean = () => false;
export const refuseSites = (isRefused: (host: string) => boolean) => {
  isRefusedSite = isRefused;
};

export function isPrivate(address: string) {
  const mapped = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address)?.[1];
  if (mapped) return privateRanges.check(mapped, 'ipv4');
  if (/^::ffff:/i.test(address)) return true;
  return privateRanges.check(address, net.isIPv6(address) ? 'ipv6' : 'ipv4');
}

const localFault = () =>
  new Fault(
    'local',
    'Brok only watches pages on the internet, not addresses on this computer or home network.',
  );

function isLocalHost(host: string) {
  if (net.isIP(host)) return isPrivate(host);
  return !host.includes('.') || LOCAL_NAME.test(host);
}

function toUrl(link: string) {
  const whole = !HAS_SCHEME.test(link) || HOST_AND_PORT.test(link) ? `https://${link}` : link;
  try {
    return new URL(whole);
  } catch {
    throw new Fault('link', 'That does not look like a link.');
  }
}

export function clean(link: unknown) {
  const url = toUrl(String(link || '').trim());
  if (!/^https?:$/.test(url.protocol) || url.username || url.password)
    throw new Fault('link', 'Only normal web links can be watched.');
  const host = url.hostname.replace(/^\[|\]$/g, '');
  if (isRefusedSite(host.toLowerCase().replace(/^www\./, '')))
    throw new Fault('blocked', `You told Brok that no Bot may open ${host}.`);
  if (!LOCAL_ALLOWED && isLocalHost(host)) throw localFault();
  return url;
}

export function lookupPublic(
  host: string,
  options: dns.LookupOptions,
  done: Parameters<net.LookupFunction>[2],
) {
  dns.lookup(host, { ...options, all: true }, (error, list) => {
    if (error) return (done as LookedUp)(error);
    if (!LOCAL_ALLOWED && list.some(({ address }) => isPrivate(address)))
      return (done as LookedUp)(localFault());
    return options.all ? done(null, list) : done(null, list[0]!.address, list[0]!.family);
  });
}
