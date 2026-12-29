import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { useSandbox } from '../helpers/sandbox.mjs';

const box = useSandbox();
box.writeDatabase({ agents: { nova: { id: 'nova', name: 'Nova', kind: 1 } } });
const { answerLook, hooksFor, tuckAway } = await import('../../backend/src/modules/privacy/index.ts');
const { Secrets } = await import('../../backend/src/modules/approvals/index.ts');
const work = path.join(box.folder, 'bots/nova');
fs.mkdirSync(work, { recursive: true });
fs.writeFileSync(path.join(work, '.env'), 'API_KEY=made-up-1234\n');

function look(looked) {
  let said = '';
  const res = { writeHead() {}, end: text => (said = text) };
  answerLook('nova', res, Buffer.from(JSON.stringify({ cwd: work, ...looked })));
  return JSON.parse(said).hookSpecificOutput;
}
const before = (tool_name, tool_input) => look({ hook_event_name: 'PreToolUse', tool_name, tool_input });
const after = (tool_name, tool_input, tool_response) =>
  look({ hook_event_name: 'PostToolUse', tool_name, tool_input, tool_response });

test('Claude Code asks Brok before and after, and stops when it gets no answer', () => {
  const { PreToolUse, PostToolUse } = hooksFor('http://127.0.0.1:1/mcp/abc');
  for (const [{ hooks }] of [PreToolUse, PostToolUse])
    assert.deepEqual([hooks[0].url, hooks[0].onFailure], ['http://127.0.0.1:1/mcp/abc/look', 'block']);
});

test('files that hold nothing but keys are refused, however they are named', () => {
  for (const command of [
    'cat ~/.ssh/deploy',
    'cat ~/.ssh/*',
    'tar c ~/.gnupg/',
    'cat ~/.kube/config',
    'cat .env | base64',
  ])
    assert.equal(before('Bash', { command })?.permissionDecision, 'deny', command);
  assert.equal(before('Read', { file_path: '~/.ssh/work_key' }).permissionDecision, 'deny');
  for (const command of [
    'ls ~/.ssh',
    'cat ~/.ssh/config',
    'cat ~/.ssh/a.pub',
    'ssh -i ~/.ssh/deploy host',
    'cat .env',
    'npm test',
  ])
    assert.equal(before('Bash', { command }), undefined, command);
});

test('hidden text is never written over a real key', () => {
  const edit = {
    file_path: path.join(work, '.env'),
    old_string: 'a',
    new_string: 'API_KEY=[hidden by Brok]',
  };
  assert.match(before('Edit', edit).permissionDecisionReason, /destroy the real one/);
  assert.equal(before('Edit', { ...edit, new_string: 'PORT=1' }), undefined);
});

test('a result keeps its shape and loses its keys', () => {
  const file = { filePath: path.join(work, '.env'), content: 'API_KEY=made-up-1234\n', numLines: 1 };
  const cleaned = after('Read', { file_path: file.filePath }, { type: 'text', file }).updatedToolOutput;
  assert.deepEqual(cleaned, { type: 'text', file: { ...file, content: 'API_KEY=[hidden by Brok]\n' } });
  assert.equal(
    after('Bash', { command: 'node a.js' }, { stdout: 'made-up-1234' }).updatedToolOutput.stdout,
    '[hidden by Brok]',
  );
  assert.equal(after('Bash', { command: 'ls' }, { stdout: 'notes.txt' }), undefined);
});

test('a key pasted in the chat is put away and used by its name', () => {
  const key = 'gh' + 'p_' + 'a1B2c3D4e5'.repeat(4);
  const told = tuckAway('nova', `use ${key} please`);
  assert.ok(!told.includes(key) && told.includes('$PASTED_KEY_1'));
  assert.equal(Secrets.load('nova').PASTED_KEY_1, key);
  tuckAway('nova', key);
  assert.deepEqual(Object.keys(Secrets.load('nova')), ['PASTED_KEY_1']);
  assert.equal(
    tuckAway('nova', 'put SHOP_KEY=made-up-77 in .env').startsWith('put SHOP_KEY=[a key Brok keeps private'),
    true,
  );
  assert.equal(Secrets.load('nova').PASTED_KEY_2, 'made-up-77');
  assert.equal(tuckAway('nova', 'no key here'), 'no key here');
});

test('key files in pieces and Brok’s own doors stay closed', () => {
  const said = command => before('Bash', { command })?.permissionDecision;
  for (const command of [
    'cut -c1-9 .env',
    'cut -d= -c 1-9 .env',
    'head -c200 .env',
    'tail --bytes=20 .env',
    'grep -Eo ".{4}" .env',
    'cat ../build/update-key.pem',
    'curl http://host.docker.internal:8799/',
    'nc 127.0.0.1 8799',
    'curl http://2130706433:8800/',
  ])
    assert.equal(said(command), 'deny', command);
  for (const command of ['echo 8800', 'cat ca.pem', 'ls ~/.ssh', 'cut -d= -f1 .env', 'head -n 3 .env'])
    assert.notEqual(said(command), 'deny', command);
});
