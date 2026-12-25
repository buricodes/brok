import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { useFakeQuickModel } from '../helpers/fake-quick-model.mjs';
import { useSandbox } from '../helpers/sandbox.mjs';

const OWNER = 'samwise';

export async function setBotsStage(database = {}) {
  os.userInfo = () => ({ username: OWNER });
  const box = useSandbox({ BROK_CLAUDE: '/usr/bin/false' });
  const model = useFakeQuickModel();
  box.writeConfig({ boxes: false, agentMode: 'api', ...model.settings });
  box.writeDatabase({
    agents: {
      brok: { id: 'brok', name: 'Brok', kind: 1, createdAtMs: 1, updatedAtMs: 1 },
      nova: {
        id: 'nova',
        name: 'Nova',
        kind: 1,
        purpose: 'Research',
        description: 'You look things up.',
        avatarShape: 'cloud',
        avatarColor: 'green',
        createdAtMs: 1,
        updatedAtMs: 1,
      },
      scone: { id: 'scone', name: 'Scone', kind: 1, title: 'Posts', createdAtMs: 1, updatedAtMs: 1 },
      room: {
        id: 'room',
        name: 'Launch',
        kind: 2,
        description: 'The launch',
        memberAgentIds: ['nova', 'scone'],
        createdAtMs: 1,
        updatedAtMs: 1,
      },
    },
    transcripts: { brok: [], nova: [], scone: [], room: [] },
    settings: { mainAgentId: 'brok' },
    ...database,
  });
  const { db } = await import('../../backend/src/lib/store.ts');
  const Config = await import('../../backend/src/config/config.ts');
  const steady = text =>
    text
      .replaceAll(box.folder, '/data')
      .replace(/\b(bot|rt|sk|bg|run|e|n)_[a-z0-9]{12,}\b/g, '$1_id')
      .replace(/\b[12]\d{12}(\.\d+)?\b/g, '1');
  const filesIn = folder =>
    Object.fromEntries(
      fs
        .readdirSync(folder, { recursive: true })
        .filter(name => fs.statSync(path.join(folder, name)).isFile())
        .sort()
        .map(name => [name, fs.readFileSync(path.join(folder, name), 'utf8')]),
    );
  return { ...box, model, db, Config, steady, filesIn };
}

export const saidBy = async work => {
  try {
    return { answer: await work() };
  } catch (error) {
    return { error: error.message };
  }
};
