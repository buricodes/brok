import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { useSandbox } from '../helpers/sandbox.mjs';

useSandbox({ BROK_PORT: '9862', BROK_CLAUDE: '/usr/bin/false', BROK_NOTCH_URL: 'http://127.0.0.1:1' });
const { db } = await import('../../backend/src/lib/store.ts');
const Posted = await import('../../backend/src/modules/posted/index.ts');
const GB = 1024 ** 3;
const FULL = { free: 4 * GB, total: 500 * GB };

test('says it once, and only when the disk is nearly full and something can go', async () => {
  Object.assign(db, {
    agents: { brok: { id: 'brok', name: 'Brok', kind: 1 } },
    settings: { mainAgentId: 'brok' },
    transcripts: { brok: [] },
  });
  assert.equal(Posted.isNearlyFull({ free: 40 * GB, total: 500 * GB }), false);
  assert.equal(Posted.isNearlyFull({ free: 10 * GB, total: 128 * GB }), false);
  assert.equal(await Posted.askWhenFull(FULL), false);
  const film = path.join(process.env.BROK_LIBRARY, 'film.mp4');
  fs.writeFileSync(film, '');
  fs.truncateSync(film, GB);
  assert.equal(await Posted.askWhenFull({ free: 90 * GB, total: 500 * GB }), false);
  assert.equal(await Posted.askWhenFull(FULL), true);
  assert.equal(await Posted.askWhenFull(FULL), false);
  assert.equal(db.transcripts.brok.at(-1).body.message.space.files[0].isFilm, true);
});
