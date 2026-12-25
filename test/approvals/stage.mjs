import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { useFakeQuickModel } from '../helpers/fake-quick-model.mjs';
import { useSandbox } from '../helpers/sandbox.mjs';

export async function setStage({ database = {}, settings = {} } = {}) {
  process.env.TMPDIR = fs.realpathSync(os.tmpdir());
  const box = useSandbox(settings);
  const model = useFakeQuickModel();
  box.writeConfig({ boxes: false, agentMode: 'api', ...model.settings });
  box.writeDatabase({
    agents: {
      brok: { id: 'brok', name: 'Brok', kind: 1 },
      nova: { id: 'nova', name: 'Nova', kind: 1 },
      scone: { id: 'scone', name: 'Scone', kind: 1 },
      room: { id: 'room', name: 'Launch', kind: 2, members: ['nova'] },
    },
    settings: { mainAgentId: 'brok' },
    ...database,
  });
  fs.mkdirSync(path.join(box.folder, 'bots/nova'), { recursive: true });
  const { db } = await import('../../backend/src/lib/store.ts');
  const Transcript = await import('../../backend/src/lib/transcript.ts');
  const BotComputer = await import('../../backend/src/modules/computers/index.ts');
  const docker = BotComputer.shellPrefix('nova').split(' exec ')[0];
  const steady = text =>
    text
      .replaceAll(box.folder, '/data')
      .replaceAll(docker, 'docker')
      .replace(/\b(apr|rule|trk|form|ask|sec|box|ho|m|e)_[a-z0-9]{12,}\b/g, '$1_id')
      .replace(/\b[12]\d{12}\b/g, '1');
  return { box, model, db, Transcript, BotComputer, steady };
}

export async function outcomeOf(work) {
  let ended = null;
  work.then(
    answer => (ended = { answer }),
    error => (ended = { error: error.message }),
  );
  for (let tries = 0; tries < 400 && !ended; tries++) await new Promise(resolve => setImmediate(resolve));
  return ended;
}
