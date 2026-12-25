import { db, now } from '../../lib/store.ts';
import * as QuickAnswer from './quickAnswer/index.ts';
import * as Inbox from '../inbox/index.ts';
import { Later } from '../models/index.ts';
import * as Mcp from '../tools/index.ts';
import * as Transcript from '../../lib/transcript.ts';
import * as Usage from '../usage/index.ts';
import type { Resolved } from '../models/types.ts';
import type { JobReport } from './types.ts';

const lastFail = new Map<string, number>();
export function failAlert(agentId: string) {
  const agent = db.agents[agentId];
  if (!agent) return;
  const now = Date.now();
  if (now - (lastFail.get(agentId) || 0) < 60_000) return;
  lastFail.set(agentId, now);
  Inbox.add({
    botId: agentId,
    section: 'errors',
    title: 'Run failed',
    message: "I hit a snag and couldn't finish that.",
    key: `fail:${agentId}`,
  });
  if (Inbox.audible(agentId, { section: 'errors' }))
    Mcp.pushAlert(
      agentId,
      agent.name || 'Brok',
      '',
      "I hit a snag and couldn't finish that just now. Give me another go in a bit.",
    );
}

export const STALL_MS = Number(process.env.BROK_STALL_MS) || 20 * 60_000;
export const WAIT_TOOLS = new Set([
  'requestTakeover',
  'askUser',
  'askForm',
  'requestSecret',
  'connectApp',
  'approve',
]);
export async function stallAlert(agentId: string, tx: string, info: JobReport) {
  const agent = db.agents[agentId];
  if (!agent) return;
  const procs = await QuickAnswer.commands(info?.pid).catch(() => []);
  const what = procs.length ? ` It is waiting on ${QuickAnswer.describe(procs.slice(0, 2))}.` : '';
  const text = `${agent.name} has been on one step for ${Math.round(STALL_MS / 60_000) || 1} minutes.${what} If that is a long download or build, leave it. Ask ${agent.name} anything meanwhile and you get a quick answer, or press Stop in its chat to end the job.`;
  Transcript.append(tx, { kind: 'notice', text, stall: true });
  Inbox.add({
    botId: agentId,
    section: 'errors',
    title: 'Might be stuck',
    message: text,
    key: `stall:${agentId}`,
  });
  if (Inbox.audible(agentId, { section: 'errors' }))
    Mcp.pushAlert(
      agentId,
      agent.name || 'Brok',
      '',
      'I have been stuck on one step for twenty minutes. Have a look at my chat when you can.',
    );
}

let lastLimitAlert = 0;
export function limitAlert(agentId: string, acct: string, routine = false) {
  const lim = (db.accountLimits ?? {})[acct];
  if (!lim) return;
  Later.noted(
    agentId,
    Transcript.append(agentId, {
      kind: 'notice',
      text: `Out of Claude usage on this account: ${lim.message} Switch account or model in Settings to keep going.`,
      ...Later.about(agentId, lim.message, routine),
    }),
  );
  Inbox.add({
    botId: agentId,
    section: 'errors',
    title: 'Out of Claude usage',
    message: lim.message,
    key: `limit:${acct}`,
  });
  if (now() - lastLimitAlert < 30 * 60_000) return;
  lastLimitAlert = now();
  Mcp.pushAlert(
    agentId,
    db.agents[agentId]?.name || 'Brok',
    '',
    'My Claude account is out of usage for now, so I had to stop. You can switch account or model in Settings.',
  );
}

const standInTold = new Map<string, number>();
export function sayStandIn(agentId: string, tid: string | null, brain: Resolved) {
  if (now() - (standInTold.get(agentId) || 0) < 3600_000) return;
  standInTold.set(agentId, now());
  Transcript.append(tid || agentId, {
    kind: 'notice',
    text: `The Claude plan has run out for now, so ${db.agents[agentId]!.name} is carrying on with ${brain.name} ${brain.where}.`,
  });
}

Usage.onSpike(
  (agentId, name, today, avg) =>
    Inbox.add({
      botId: agentId,
      section: 'heads',
      title: 'High usage today',
      message: `About $${today.toFixed(2)} of compute today.`,
      key: `spike:${agentId}`,
    }) &&
    Inbox.audible(agentId, { section: 'heads' }) &&
    Mcp.pushAlert(
      agentId,
      name || 'Brok',
      '',
      `Heads up, I've used about $${today.toFixed(2)} of compute today${avg ? `, roughly ${Math.round(today / avg)} times my usual` : ''}. Check Settings, Usage if that looks off.`,
    ),
);
