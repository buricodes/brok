import test from 'node:test';
import assert from 'node:assert/strict';
import { failure, useFakePrograms } from '../helpers/fake-programs.mjs';
import { useSandbox } from '../helpers/sandbox.mjs';

useSandbox().writeConfig({ boxes: true });
let opens = () => failure('no such app');
let isUp = false;
const ANSWERS = { info: { out: '27' }, image: { out: 'abc' }, ps: { out: '' } };
const started = useFakePrograms(({ program, given }) => {
  if (program === '/usr/bin/open') {
    assert.deepEqual(given, ['-ga', 'Docker']);
    return opens();
  }
  if (!isUp) return given[0] === 'info' ? { out: '' } : failure('Cannot connect to the Docker daemon');
  return ANSWERS[given[0]] ?? failure('No such object');
});
const Computers = await import('../../backend/src/modules/computers/index.ts');
const openings = () => started.filter(({ program }) => program === '/usr/bin/open').length;
const canStart = process.platform === 'darwin' && Computers.installed();

test('Docker that will not open is tried once, then not again for a while', { skip: !canStart }, async () => {
  const both = await Promise.all([Computers.ensure('nova'), Computers.ensure('ada')]);
  assert.deepEqual(both, [null, null]);
  assert.equal(openings(), 1);
  assert.equal(await Computers.ensure('nova'), null);
  assert.equal(openings(), 1);
});

test('after ten minutes it is tried again and waits until Docker answers', { skip: !canStart }, async () => {
  const realNow = Date.now;
  Date.now = () => realNow() + 11 * 60_000;
  opens = () => {
    isUp = true;
    return { out: '' };
  };
  await Computers.ensure('nova');
  Date.now = realNow;
  assert.equal(openings(), 2);
  assert.ok(started.some(({ given }) => given[0] === 'inspect' || given[0] === 'ps'));
});
