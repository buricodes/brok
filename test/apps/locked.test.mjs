import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { act } from '../helpers/bot-tools.mjs';

const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'brok-locked-'));
const keys = path.join(folder, 'keys.json');
const UNREADABLE = 'the key store does not answer';
let brok;

before(async () => {
  fs.writeFileSync(keys, UNREADABLE);
  const apps = {
    linear: { id: 'linear', name: 'Linear', url: 'https://linear.test/mcp', at: 1, bots: ['nova'] },
  };
  brok = await startBrok(9616, { ...structuredClone(TEAM), apps }, { BROK_KEYS_FILE: keys });
});
after(async () => {
  await brok?.stop();
  fs.rmSync(folder, { recursive: true, force: true });
});

test('a key store that does not answer never costs a sign in', async () => {
  const [app] = (await act(brok, 'apps')).apps;
  assert.equal(app.state, 'in');
  assert.equal(fs.readFileSync(keys, 'utf8'), UNREADABLE);
  assert.ok(!fs.existsSync(path.join(process.env.BROK_DATA, 'apps.enc')));
});
