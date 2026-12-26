import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { useFakePrograms } from '../helpers/fake-programs.mjs';
import { useRecording } from '../helpers/recording.mjs';
import { setEngineStage } from './stage.mjs';

let step;
let job;
useFakePrograms(({ program }) => {
  if (!program.endsWith('ps') || !step) return { out: '' };
  return { out: `${step.pid} ${job} 00:20 1.0 npm test\n` };
});
const stage = await setEngineStage();
const { Engine, heard, shownIn, quiet, until } = stage;
const record = useRecording(path.join(import.meta.dirname, 'stop-step-recorded.json'), stage.steady);
const { running } = await import('../../backend/src/modules/engine/running.ts');

test('stopping a step ends its command, tells the chat and the job goes on', async () => {
  Engine.sendUserMessage('nova', 'scene:forever');
  await until(() => heard().length === 1, 'the job started');
  job = running.get('nova').info().pid;
  step = spawn('/bin/sleep', ['60']);
  const ended = new Promise(resolve => step.once('exit', (code, signal) => resolve(signal)));
  record('answer', await Engine.stopStep('nova'));
  assert.equal(await ended, 'SIGTERM');
  step = null;
  await until(() => heard().length === 2, 'the job was told');
  await quiet();
  record('heard', heard());
  record('rows', shownIn('nova'));
});
