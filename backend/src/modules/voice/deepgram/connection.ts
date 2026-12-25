import https from 'node:https';
import { authorization, enabled, HOST } from './api.ts';

const KEEP_ALIVE_MS = 20_000;
const MOST_SOCKETS = 4;
const PING_MS = 4000;
const WARM_MS = 60_000;

export const connections = new https.Agent({
  keepAlive: true,
  keepAliveMsecs: KEEP_ALIVE_MS,
  maxSockets: MOST_SOCKETS,
});

let warmUntil = 0;
let warmTimer: NodeJS.Timeout | null = null;

const ping = () =>
  https
    .get({ host: HOST, path: '/v1/projects', agent: connections, headers: authorization() }, response =>
      response.resume(),
    )
    .on('error', () => {});

function keepWarm() {
  if (Date.now() <= warmUntil) return ping();
  clearInterval(warmTimer!);
  warmTimer = null;
}

export function warm(duration = WARM_MS) {
  if (!enabled()) return;
  warmUntil = Math.max(warmUntil, Date.now() + duration);
  if (warmTimer) return;
  ping();
  warmTimer = setInterval(keepWarm, PING_MS);
}
