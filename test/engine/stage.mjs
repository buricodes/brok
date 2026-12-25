import fs from 'node:fs';
import path from 'node:path';
import { until } from '../helpers/fake-clock.mjs';
import { useFakeQuickModel } from '../helpers/fake-quick-model.mjs';
import { useSandbox } from '../helpers/sandbox.mjs';

const FAKE_CLAUDE = path.join(import.meta.dirname, '../helpers/fake-claude.mjs');
const MADE = { kind: 1, createdAtMs: 1, updatedAtMs: 1 };
const HIDDEN = new Set(['timestampMs', 'doneMs', 'id', 'at', 'ms']);

export async function setEngineStage({ bots = {}, config = {}, transcripts = {} } = {}) {
  const box = useSandbox({ BROK_CLAUDE: FAKE_CLAUDE });
  const log = path.join(box.folder, 'claude.log');
  process.env.FAKE_CLAUDE_LOG = log;
  fs.writeFileSync(log, '');
  const model = useFakeQuickModel();
  box.writeConfig({ boxes: false, agentMode: 'claude', ...model.settings, ...config });
  box.writeDatabase({
    agents: {
      brok: { id: 'brok', name: 'Brok', ...MADE },
      nova: { id: 'nova', name: 'Nova', purpose: 'Research', ...MADE },
      kim: { id: 'kim', name: 'Kim', ...MADE },
      ...Object.fromEntries(Object.entries(bots).map(([id, bot]) => [id, { id, ...MADE, ...bot }])),
    },
    transcripts: { brok: [], nova: [], kim: [], ...transcripts },
    settings: { mainAgentId: 'brok' },
  });
  const { db } = await import('../../backend/src/lib/store.ts');
  const Engine = await import('../../backend/src/modules/engine/index.ts');
  const steady = text =>
    text
      .replaceAll(box.folder, '/data')
      .replace(/\b[a-z]+_[a-z0-9]{12,}\b/g, 'some_id')
      .replace(/session-\d+/g, 'session-1');
  const heard = () =>
    fs
      .readFileSync(log, 'utf8')
      .split('\n')
      .filter(Boolean)
      .flatMap(line => JSON.parse(line).heard ?? []);
  const shownIn = id =>
    (db.transcripts[id] ?? []).map(({ body }) =>
      Object.fromEntries(Object.entries(body).filter(([name]) => !HIDDEN.has(name))),
    );
  const quiet = () => until(() => !Engine.runningIds().length, 'every Bot is done');
  return { ...box, model, db, Engine, steady, heard, shownIn, quiet, until };
}
