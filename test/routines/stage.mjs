import fs from 'node:fs';
import path from 'node:path';
import { pass, sleep, startFakeClock, stopFakeClock } from '../helpers/fake-clock.mjs';
import { useSandbox } from '../helpers/sandbox.mjs';

process.env.TZ = 'Europe/London';
export const NOTCH_URL = 'http://127.0.0.1:9662';
export const sandbox = useSandbox({
  BROK_NOTCH_URL: NOTCH_URL,
  BROK_HOOK_PORT: '9661',
  BROK_CLAUDE: '/usr/bin/false',
});
fs.writeFileSync(path.join(sandbox.folder, 'mascot.token'), 'token');
process.env.BROK_OPENED = path.join(sandbox.folder, 'opened');

const mailFile = path.join(sandbox.folder, 'mail.json');
fs.writeFileSync(
  mailFile,
  JSON.stringify({
    known: ['ann@example.com'],
    list: [
      { id: '1', from: 'Ann <ann@example.com>', subject: 'Invoice', at: '2026-03-10T08:00:00Z', file: true },
      { id: '2', from: 'Bob <bob@example.com>', subject: 'Hi', at: '2026-03-10T08:00:00Z' },
    ],
  }),
);
process.env.BROK_MAIL_STAND = mailFile;

const { db } = await import('../../backend/src/lib/store.ts');
const { Attention } = await import('../../backend/src/modules/approvals/index.ts');
export const Routines = await import('../../backend/src/modules/routines/index.ts');
export { db };

export { pass };
export { settle, until } from '../helpers/fake-clock.mjs';
export const stop = stopFakeClock;
export const MINUTE = 60_000;
export const HOUR = 60 * MINUTE;
export const DAY = 24 * HOUR;
export const clock = words => new Date(words.replace(' ', 'T')).getTime();
export const turns = [];
export const reports = [];
let alertsBefore = 0;

export function openStage(start, routines = {}) {
  stop();
  const startedAt = clock(start);
  alertsBefore = Attention.recentAlerts().length;
  startFakeClock(startedAt);
  turns.length = 0;
  reports.length = 0;
  for (const id of ['brok', 'nova']) Routines.Mishaps.forget(id);
  Object.assign(db, {
    agents: {
      brok: { id: 'brok', name: 'Brok', kind: 1 },
      nova: { id: 'nova', name: 'Nova', kind: 1 },
    },
    settings: { mainAgentId: 'brok' },
    transcripts: { brok: [], nova: [] },
    routines: {},
    inbox: [],
    usage: [],
    accountLimits: {},
    emailAccounts: [],
    control: undefined,
  });
  for (const [id, routine] of Object.entries(routines))
    db.routines[id] = {
      id,
      agentId: 'nova',
      name: `Routine ${id}`,
      prompt: `Do ${id}`,
      schedule: '0 9 * * *',
      triggerDescription: 'At 09:00 AM',
      isEnabled: true,
      createdAt: startedAt - DAY,
      runs: [],
      ...routine,
    };
  Routines.startScheduler(
    (agentId, text, onDone, transcriptId) => turns.push({ agentId, text, onDone, transcriptId }),
    (agentId, name, said) => reports.push({ agentId, name, said }),
  );
}

export function goTo(words) {
  pass(clock(words) - Date.now());
}
export function sleepUntil(words) {
  sleep(clock(words) - Date.now());
}

export const notices = agentId =>
  db.transcripts[agentId].filter(row => row.kind === 'notice').map(row => row.body.text);
export const alerts = () => Attention.recentAlerts().slice(alertsBefore);
export const plain = value => JSON.parse(JSON.stringify(value));
