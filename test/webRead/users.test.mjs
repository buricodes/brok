import test from 'node:test';
import assert from 'node:assert/strict';
import { useSandbox } from '../helpers/sandbox.mjs';

useSandbox();
const { Focus } = await import('../../backend/src/modules/mac/index.ts');
const { Teams } = await import('../../backend/src/modules/bots/index.ts');
const { OWN_TOOLS } = await import('../../backend/src/modules/models/talk/ownTools.ts');

const INSIDE = ['http://127.0.0.1:1/a', 'http://localhost/a', 'http://192.168.1.1/a', 'http://[::1]/a'];
const toolNamed = (tools, name) => tools.find(tool => tool.name === name);
const readers = {
  'a download': url => toolNamed(Focus.TOOLS, 'download').run('brok', { url }),
  'reading a page': url => toolNamed(OWN_TOOLS, 'WebFetch').run({ url }, {}),
  'adding a team': url => Teams.preview(url),
};

for (const [what, read] of Object.entries(readers))
  test(`${what} never reaches this computer or the home network`, async () => {
    for (const url of INSIDE) await assert.rejects(async () => read(url), /not addresses on this computer/);
  });
