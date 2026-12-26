import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { TEAM } from '../helpers/brok.mjs';
import { useSandbox } from '../helpers/sandbox.mjs';

const sandbox = useSandbox({ BROK_REPO: 'made-up/brok' });
sandbox.writeDatabase(TEAM);
const { whatsNew } = await import('../../backend/src/modules/tools/botTools/news.ts');
const { VERSION } = await import('../../backend/src/modules/updates/index.ts');
const { db } = await import('../../backend/src/lib/store.ts');
let answer;
globalThis.fetch = async () => answer();
beforeEach(() => {
  db.update = {};
  db.inbox = [];
});

test('a newer version is told with its notes, without an alert', async () => {
  answer = () => Response.json({ tag_name: 'v99.0.0', body: 'Reactions and maps' });
  const said = await whatsNew.run('nova', {});
  assert.match(said, new RegExp(`has Brok ${VERSION.replaceAll('.', '\\.')}`));
  assert.match(said, /99\.0\.0 is out.*Update button[\s\S]*Reactions and maps/);
  assert.equal(db.inbox.length, 0);
});

test('the newest version already', async () => {
  answer = () => Response.json({ tag_name: `v${VERSION}`, body: '' });
  assert.match(await whatsNew.run('nova', {}), /newest version[\s\S]*None written/);
});

test('without the internet it says so', async () => {
  answer = () => {
    throw new Error('offline');
  };
  assert.match(await whatsNew.run('nova', {}), /could not be read \(offline\)/);
});
