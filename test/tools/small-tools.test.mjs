import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { startBrok } from '../helpers/brok.mjs';
import { FAKE_CLAUDE, saved, toolsOf } from '../helpers/bot-tools.mjs';
import { until } from '../helpers/talk.mjs';

let brok;
let nova;

before(async () => {
  brok = await startBrok(9670, undefined, { BROK_CLAUDE: FAKE_CLAUDE });
  nova = await toolsOf(brok, 'nova');
});
after(() => brok?.stop());

const secretsOf = bot =>
  fs.readFileSync(path.join(process.env.BROK_DATA, 'bots', bot, '.secrets.env'), 'utf8');

test('a Bot changes its own title and look, and nothing else', async () => {
  const before = saved().agents.nova;
  assert.match(
    await nova.call('change_own_look', { title: ' Trip   planner ', shape: 'Star', color: 'cyan' }),
    /Changed/,
  );
  await until(() => saved().agents.nova.avatarShape === 'star', 'the look is saved');
  const bot = saved().agents.nova;
  assert.equal(bot.purpose, 'Trip planner');
  assert.equal(bot.faceColor, 'cyan');
  assert.equal(bot.name, before.name);
  assert.equal(bot.description, before.description);
});

test('a look that does not exist is refused with the ones that do', async () => {
  assert.match(await nova.call('change_own_look', { shape: 'dragon' }), /no shape called dragon.*pebble/);
  assert.match(await nova.call('change_own_look', { title: '  ' }), /Pass a title/);
  assert.equal(saved().agents.nova.avatarShape, 'star');
});

test('a made secret is kept private and never told to the Bot', async () => {
  const said = await nova.call('make_secret', { name: 'SESSION_SECRET' });
  const [, value] = /^SESSION_SECRET="([\w-]{43})"$/m.exec(secretsOf('nova'));
  assert.match(said, /\$SESSION_SECRET/);
  assert.ok(!said.includes(value));
});

test('a secret that is there already is never replaced', async () => {
  const before = secretsOf('nova');
  assert.match(await nova.call('make_secret', { name: 'SESSION_SECRET' }), /already a secret/);
  assert.match(await nova.call('make_secret', { name: 'not a name' }), /must look like/);
  assert.equal(secretsOf('nova'), before);
});

test('a made secret cannot take the place of something Brok or the system needs', async () => {
  const before = secretsOf('nova');
  for (const name of ['PATH', 'NODE_OPTIONS', 'ANTHROPIC_API_KEY', 'CLAUDE_CODE_OAUTH_TOKEN', 'BROK_KEY'])
    assert.match(await nova.call('make_secret', { name }), /cannot be used here/);
  assert.equal(secretsOf('nova'), before);
});
