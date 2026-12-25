import type { IncomingMessage, ServerResponse } from 'node:http';
import { db, now } from '../../lib/store.ts';
import * as Transcript from '../../lib/transcript.ts';
import { HandOff as Handoff } from '../../modules/approvals/index.ts';
import * as Meetings from '../../modules/meetings/index.ts';
import { asJson } from './reply.ts';
import { counts, describeBot, describeRow } from './state.ts';

const PING_MS = 15_000;

export function sendEvents(_req: IncomingMessage, res: ServerResponse) {
  res.writeHead(200, {
    'content-type': 'text/event-stream',
    'cache-control': 'no-store',
    connection: 'keep-alive',
  });
  const send = (event: string, data: unknown) => res.write(`event: ${event}\ndata: ${asJson(data)}\n\n`);
  send('hello', { at: now() });
  const stops = [
    Transcript.onRows((agentId, rows) => send('rows', { agentId, rows: rows.map(describeRow) })),
    Transcript.onLive(agentId =>
      send('live', { agentId, running: Transcript.isLive(agentId), handoff: Handoff.current(agentId) }),
    ),
    Transcript.onRoster(agentId => {
      const bot = db.agents[agentId];
      send('roster', { agentId, agent: bot ? describeBot(bot) : null });
    }),
    Transcript.onStateChanged((agentId, families) => send('state', { agentId, families })),
    Meetings.onChange(() => send('meeting', Meetings.liveNews())),
  ];
  const ping = setInterval(() => send('ping', counts()), PING_MS);
  res.on('close', () => {
    for (const stop of stops) stop();
    clearInterval(ping);
  });
}
