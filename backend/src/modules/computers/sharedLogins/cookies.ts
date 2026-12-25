import type { Cookie } from '../types.ts';

const OWN_MAC = /^(localhost|127\.0\.0\.1|\[::1\])$/;

export const idOf = ({ name, domain, path }: Cookie) => `${name}\t${domain}\t${path}`;
export const signatureOf = ({ value, session, expires }: Cookie) =>
  `${value}\t${session ? 0 : Math.round(expires || 0)}`;

const hasEnd = ({ session, expires }: Cookie) => !session && expires! > 0;

export const isLive = (cookie: Cookie) =>
  (!hasEnd(cookie) || cookie.expires! * 1000 > Date.now()) && !OWN_MAC.test(cookie.domain.replace(/^\./, ''));

export const forBrowser = (cookie: Cookie): Cookie => ({
  name: cookie.name,
  value: cookie.value,
  domain: cookie.domain,
  path: cookie.path,
  secure: cookie.secure,
  httpOnly: cookie.httpOnly,
  ...(cookie.sameSite ? { sameSite: cookie.sameSite } : {}),
  ...(cookie.priority ? { priority: cookie.priority } : {}),
  ...(hasEnd(cookie) ? { expires: cookie.expires } : {}),
  ...(cookie.partitionKey ? { partitionKey: cookie.partitionKey } : {}),
});

export const ended = (cookie: Cookie): Cookie => ({ ...cookie, value: '', session: false, expires: 1 });
