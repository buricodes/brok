import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeElectron } from '../helpers/fake-electron.mjs';
import { loadPart } from '../helpers/mac-app.mjs';
import { useSandbox } from '../helpers/sandbox.mjs';

const { folder } = useSandbox();
const notes = [];
const mac = { note: (...given) => notes.push(given), channels: new Map(), questions: new Map() };
const electron = fakeElectron(mac, folder);
const { shouldStayAwake } = await loadPart('main/awake/reason.ts', electron);
const { lookAtWork, letSleep } = await loadPart('main/awake/index.ts', electron);

const MINUTE = 60_000;
const quiet = { now: 0, working: [], pending: [], next: null };
const working = { ...quiet, working: [{ id: 'sage' }] };
const PLUGGED_IN = false;
const ON_BATTERY = true;

test('a working Bot keeps the Mac awake, on battery too', () => {
  assert.equal(shouldStayAwake(quiet, PLUGGED_IN), false);
  assert.equal(shouldStayAwake(working, ON_BATTERY), true);
});
test('a Bot that waits for an answer does not, a memory to keep makes no difference', () => {
  const asks = { ...working, pending: [{ kind: 'approval', botId: 'sage' }] };
  assert.equal(shouldStayAwake(asks, PLUGGED_IN), false);
  assert.equal(shouldStayAwake({ ...asks, working: [{ id: 'sage' }, { id: 'scout' }] }, PLUGGED_IN), true);
  assert.equal(
    shouldStayAwake({ ...working, pending: [{ kind: 'memory', botId: 'sage' }] }, PLUGGED_IN),
    true,
  );
});
test('a routine within the hour counts only while plugged in', () => {
  const due = minutes => ({ ...quiet, next: { at: minutes * MINUTE } });
  assert.equal(shouldStayAwake(due(59), PLUGGED_IN), true);
  assert.equal(shouldStayAwake(due(59), ON_BATTERY), false);
  assert.equal(shouldStayAwake(due(61), PLUGGED_IN), false);
});
test('the Mac is held once, let go when the work ends, and when Brok stops answering', async t => {
  let answer = async () => Response.json(working);
  t.mock.method(globalThis, 'fetch', () => answer());
  await lookAtWork();
  await lookAtWork();
  assert.deepEqual(notes.splice(0), [['stay awake', 'prevent-app-suspension']]);
  answer = async () => Response.json(quiet);
  await lookAtWork();
  assert.deepEqual(notes.splice(0), [['may sleep', 7]]);
  answer = async () => Response.json(working);
  await lookAtWork();
  answer = async () => {
    throw new Error('Brok is away');
  };
  await lookAtWork();
  await lookAtWork();
  assert.deepEqual(notes.splice(0), [['stay awake', 'prevent-app-suspension']]);
  await lookAtWork();
  letSleep();
  assert.deepEqual(notes.splice(0), [['may sleep', 7]]);
});
