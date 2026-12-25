import type { ServerResponse } from 'node:http';
import * as Apps from '../apps/index.ts';
import * as GoogleFiles from '../google/index.ts';
import { ANSWERED } from '../../lib/reply.ts';
import { landingPage, type Landing } from './landingPage.ts';

interface Service {
  landing: (query: URLSearchParams) => Landing | Promise<Landing>;
}

const HEADERS = {
  'content-type': 'text/html; charset=utf-8',
  'cache-control': 'no-store',
  'referrer-policy': 'no-referrer',
  'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'",
};

const landOn =
  (service: Service) =>
  async ({ query, res }: { query: URLSearchParams; res: ServerResponse }) => {
    const landing = await service.landing(query);
    res.writeHead(200, HEADERS);
    res.end(landingPage(landing));
    return ANSWERED;
  };

export const gets = {
  '/brok/apps/back': landOn(Apps),
  '/brok/google/back': landOn(GoogleFiles),
};
