import fs from 'node:fs';
import * as Apps from '../apps.mjs';
import * as GoogleFiles from '../gfiles.mjs';
import { ANSWERED } from './reply.mjs';

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const plainText = text => String(text).replace(/[&<>"]/g, character => ENTITIES[character]);
const HEADERS = {
  'content-type': 'text/html; charset=utf-8',
  'cache-control': 'no-store',
  'referrer-policy': 'no-referrer',
  'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'",
};

const landOn =
  service =>
  async ({ query, res }) => {
    const { ok, title, text } = await service.landing(query);
    const template = fs.readFileSync(new URL('../appback.html', import.meta.url), 'utf8');
    res.writeHead(200, HEADERS);
    res.end(
      template
        .replace('%STATE%', ok ? 'yes' : 'no')
        .replaceAll('%TITLE%', () => plainText(title))
        .replace('%TEXT%', () => plainText(text)),
    );
    return ANSWERED;
  };

export const gets = {
  '/brok/apps/back': landOn(Apps),
  '/brok/google/back': landOn(GoogleFiles),
};
