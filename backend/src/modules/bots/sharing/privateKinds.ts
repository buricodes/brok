import type { PrivateKind } from '../types.ts';

export const INSTEAD: Record<PrivateKind, string> = {
  email: '[an email address]',
  person: '[a name]',
  company: '[a company]',
  phone: '[a phone number]',
  address: '[an address]',
  key: '[a key]',
  path: '~',
  link: '[a private link]',
  other: '[left out]',
};
export const SURE_SIGNS: [PrivateKind, RegExp][] = [
  [
    'key',
    /\b(?:sk|pk|rk|whsec)[-_][A-Za-z0-9_-]{12,}|\bgh[pousr]_[A-Za-z0-9]{20,}|\bgithub_pat_\w{20,}|\bxox[abprs]-[\w-]{10,}|\bAKIA[A-Z0-9]{12,}|\bAIza[\w-]{30,}|\bglpat-[\w-]{15,}|\bhf_[A-Za-z0-9]{20,}|\bntn_\w{20,}|\beyJ[\w-]{10,}\.[\w-]{10,}\.[\w-]*|-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z ]*PRIVATE KEY-----|$)|\b(?=[A-Za-z0-9_-]*\d)(?=[A-Za-z0-9_-]*[A-Za-z])[A-Za-z0-9_-]{32,}\b/g,
  ],
  [
    'key',
    /(?<=(?:password|passwort|passcode|api[ _-]?key|secret|token)["']?\s*(?:is|=|:)\s*["']?)(?!\$|your\b|the\b|\[)[^\s"',;]{6,}/gi,
  ],
  [
    'link',
    /https?:\/\/[^\s)"'<>]*(?:[?&#](?:key|token|auth|secret|sig|signature|password|code)=|hooks\.slack\.com|\/hooks\/|\/webhooks?\/)[^\s)"'<>]*/gi,
  ],
  ['email', /[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g],
  ['path', /\/(?:Users|home)\/[^/\s"'`)]+/g],
  ['phone', /(?<![\w./-])\+\d[\d ().-]{7,17}\d(?![\w-])/g],
];
