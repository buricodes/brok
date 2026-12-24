const net = require('node:net');

const REMEMBER_MS = 30_000;
const REMEMBER_MAX = 500;
const LOCAL_ALLOWED = !!process.env.BROK_WATCH_LOCAL;
const PRIVATE_V4 = [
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
];
const PRIVATE_V6 = [
  ['::', 127],
  ['fc00::', 7],
  ['fe80::', 10],
  ['ff00::', 8],
  ['64:ff9b::', 96],
  ['2002::', 16],
];
const privateRanges = new net.BlockList();
for (const [address, bits] of PRIVATE_V4) privateRanges.addSubnet(address, bits, 'ipv4');
for (const [address, bits] of PRIVATE_V6) privateRanges.addSubnet(address, bits, 'ipv6');

function isPrivate(address) {
  const [, wrapped] = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/i.exec(address) || [];
  if (wrapped) return privateRanges.check(wrapped, 'ipv4');
  if (/^::ffff:/i.test(address)) return true;
  return privateRanges.check(address, net.isIPv6(address) ? 'ipv6' : 'ipv4');
}
async function hostIsPublic(session, host) {
  if (net.isIP(host)) return !isPrivate(host);
  try {
    const { endpoints } = await session.resolveHost(host);
    return !endpoints.some(({ address }) => isPrivate(address));
  } catch {
    return true;
  }
}

function createGate({ localAllowed = LOCAL_ALLOWED } = {}) {
  const known = new Map();
  return async function mayOpen(session, link) {
    let url;
    try {
      url = new URL(link);
    } catch {
      return false;
    }
    if (['data:', 'blob:', 'about:'].includes(url.protocol)) return true;
    if (!['http:', 'https:', 'ws:', 'wss:'].includes(url.protocol)) return false;
    if (localAllowed) return true;
    const host = url.hostname.replace(/^\[|\]$/g, '');
    const before = known.get(host);
    if (before && Date.now() - before.at < REMEMBER_MS) return before.ok;
    const ok = await hostIsPublic(session, host);
    if (known.size > REMEMBER_MAX) known.clear();
    known.set(host, { ok, at: Date.now() });
    return ok;
  };
}

module.exports = { createGate, isPrivate };
