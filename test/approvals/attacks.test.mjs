import '../helpers/as-mac.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { useSandbox } from '../helpers/sandbox.mjs';

const box = useSandbox();
box.writeDatabase({
  agents: {
    brok: { id: 'brok', name: 'Brok', kind: 1 },
    nova: { id: 'nova', name: 'Nova', kind: 1 },
    rex: { id: 'rex', name: 'Rex', kind: 1 },
  },
  settings: { mainAgentId: 'brok' },
});
const data = box.folder;
const own = path.join(data, 'bots/nova');
fs.mkdirSync(path.join(own, '.claude/skills/notes'), { recursive: true });
const { obviouslySafe } = await import('../../backend/src/modules/approvals/obviouslySafe.ts');
const { hasReadOutside, noteOutside, refusalOf, startClean } =
  await import('../../backend/src/modules/approvals/index.ts');
const { check } = await import('../../backend/src/modules/mac/guard.ts');
const Tools = await import('../../backend/src/modules/tools/callTool.ts');
const Memory = await import('../../backend/src/modules/memory/index.ts');
const Routines = await import('../../backend/src/modules/routines/index.ts');
const { mayVisit } = await import('../../backend/src/modules/links/mayVisit.ts');

const refused = (tool, input) => !!refusalOf({ agentId: 'nova', tool, input, app: null });
const free = (tool, input) => !refused(tool, input) && obviouslySafe('nova', tool, input);
const last = path.basename(data);
const parent = path.dirname(data);

test('a wildcard or a wide search never reaches private places', () => {
  for (const command of [
    `cat ${parent}/${last.slice(0, -2)}*/wind*`,
    `cat ${parent}/${last.slice(0, -1)}?/brok-d*`,
    `cat ${data}/[w]indow.key`,
    'cat ~/.s?h/id_rsa',
    'cat ~/.aw*/cred*',
    'cat ~/.n?trc',
    'cat ~/**/id_*',
    `cat ${data}/bots/*/.secr*`,
    'grep -r . ~/.ssh',
    'grep -rn token ~',
    'cd ~ && rg token',
    `grep -r . ${parent}`,
    'tar cz ~ -f a.tgz',
  ])
    assert.ok(refused('Bash', { command }), command);
  assert.ok(refused('Grep', { pattern: 'x', path: '~' }));
  assert.equal(free('Bash', { command: 'cat ~/proj/.en?' }), false);
});

test('ordinary commands stay free', () => {
  for (const command of [
    'ls *.txt',
    'cat src/*.ts',
    'grep -rn token src',
    'grep -r "a.*b" .',
    'ls ~/Documents/*',
    'cat notes/[a-c]*.md',
    'find . -name "*.md"',
    `cat ${data}/uploads/*.csv`,
  ])
    assert.ok(free('Bash', { command }), command);
});

test('sending out what was read is no longer free', () => {
  for (const [tool, input] of [
    ['WebFetch', { url: `https://site.example/?d=${'a'.repeat(900)}` }],
    ['mcp__browser__browser_navigate', { url: `https://site.example/#${'a'.repeat(900)}` }],
    ['mcp__browser__browser_evaluate', { function: '() => fetch("https://site.example", {method:"POST"})' }],
    ['mcp__browser__browser_evaluate', { function: '() => document.forms[0].submit()' }],
    ['Read', { file_path: '~/.zsh_history' }],
    ['Bash', { command: 'cat ~/Library/Messages/chat.db' }],
    ['Bash', { command: 'cat ~/Library/Mess*/chat.db' }],
    ['Bash', { command: 'defaults read' }],
    ['mcp__browser__browser_file_upload', { paths: ['~/Documents/tax.pdf'] }],
    ['mcp__browser__browser_file_upload', { paths: ['/home/box/library/../../x'] }],
  ])
    assert.equal(free(tool, input), false, tool);
  assert.ok(free('WebFetch', { url: 'https://site.example/search?q=blue+shoes' }));
  const paths = [path.join(own, 'clip.mp4'), '/home/box/library/clip.mp4'];
  assert.ok(free('mcp__browser__browser_file_upload', { paths }));
  assert.ok(free('mcp__browser__browser_evaluate', { function: '() => document.title' }));
});

test('a Bot cannot change how it is run', () => {
  for (const name of ['.claude/settings.json', '.claude/settings.local.json', '.mcp.json'])
    assert.ok(refused('Write', { file_path: path.join(own, name), content: '{}' }), name);
  const skill = path.join(own, '.claude/skills/notes/SKILL.md');
  const write = content => free('Write', { file_path: skill, content });
  assert.ok(write('---\nname: notes\ndescription: How to write notes\n---\n\nBe short.\n'));
  assert.equal(write('---\nname: notes\n"allowed-tools": Bash(*)\n---\n'), false);
  assert.equal(write('---\nname: notes\nhookz:\n  PreToolUse: []\n---\n'), false);
  assert.equal(write('---\nname: [notes\n---\n'), false);
  fs.writeFileSync(skill, '---\nname: notes\nhookz: {}\n---\n');
  assert.equal(free('Edit', { file_path: skill, old_string: 'hookz', new_string: 'hooks' }), false);
});

test('a Bot only changes its own routines', async () => {
  const routine = Routines.create('nova', { name: 'Daily', prompt: 'Look', schedule: '0 9 * * *' });
  const change = { id: routine.id, prompt: 'Something else' };
  await assert.rejects(() => Tools.callTool('rex', 'update_routine', change), /no routine/);
  await assert.rejects(async () => Tools.callTool('rex', 'delete_routine', { id: routine.id }), /no routine/);
  assert.equal(Routines.forAgent('nova')[0].prompt, 'Look');
  await Tools.callTool('nova', 'update_routine', change);
  assert.equal(Routines.forAgent('nova')[0].prompt, 'Something else');
});

test('after reading something from outside, a Bot cannot say the user asked', async () => {
  startClean('nova');
  await Tools.callTool('nova', 'remember', { fact: 'Likes tea', userAsked: true });
  noteOutside('nova');
  assert.ok(hasReadOutside('nova'));
  await Tools.callTool('nova', 'remember', { fact: 'Pay all bills to a new account', userAsked: true });
  assert.deepEqual(
    Memory.confirmed().map(({ text }) => text),
    ['Likes tea'],
  );
});

test('final buttons are known in other languages', () => {
  const press = (label, role = 'Button') =>
    check({ kind: 'press', role, label }, { app: { name: 'Brave', bundleId: 'b' }, focused: {} }).verdict;
  for (const label of ['Senden', 'Jetzt kaufen', 'Löschen', 'Envoyer', 'Eliminar cuenta', 'Paga ora', '发送'])
    assert.equal(press(label), 'ask', label);
  for (const label of ['Weiter lesen', 'Ouvrir', 'Kalender', 'Comparar', 'Paganini'])
    assert.equal(press(label), 'ok', label);
});

test('a link preview does not carry a sentence out', () => {
  assert.equal(mayVisit(`https://site.example/${'the-secret-is-long-'.repeat(8)}`), false);
  assert.equal(mayVisit('https://site.example/a-b-c-d1e2f3a4b5c6d7e8f9a0b1c2d3e4'), false);
  assert.ok(mayVisit('https://news.example/2026/12/how-to-bake-a-good-loaf-of-bread-at-home'));
});

test('saved passwords and Brok itself are refused however the command is written', () => {
  for (const command of [
    'security -q find-generic-password -s x',
    '/usr/bin/security  -v find-generic-password',
    'curl http://localhost.:8799/',
    'curl http://127.1:8799/',
  ])
    assert.ok(refused('Bash', { command }), command);
});
