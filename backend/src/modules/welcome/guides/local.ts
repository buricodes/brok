import fs from 'node:fs';
import path from 'node:path';
import * as Platform from '../../../lib/platform.ts';
import { Ollama } from '../../models/index.ts';
import { localPick, sizeOf, useLocal } from '../brains.ts';
import { HERE } from '../here.ts';
import { download, hasRoomFor, installApp, withTemporaryFolder } from '../installing.ts';
import { openInBackground, runProgram } from '../programs.ts';
import { rememberBrain } from '../repository.ts';
import type { Guide, Plan } from '../types.ts';

const APP = '/Applications/Ollama.app';
const DOWNLOAD = 'https://ollama.com/download/Ollama-darwin.zip';
const MAKER = '3MU9H2V9Y9';
const UNPACK_TIME = 180_000;
const ANSWER_TIME = 300_000;
const START_TRIES = 40;
const START_PAUSE = 1500;
const SPARE_GB = 4;

const isRunning = async () => (await Ollama.look(true)).running;

const install = (guide: Guide) =>
  withTemporaryFolder(async folder => {
    const archive = path.join(folder, 'ollama.zip');
    await download(DOWNLOAD, archive, guide);
    await runProgram('/usr/bin/ditto', ['-x', '-k', archive, folder], UNPACK_TIME);
    await installApp(path.join(folder, 'Ollama.app'), MAKER);
  });

async function startOllama(guide: Guide) {
  if (await isRunning()) return;
  if (Platform.MAC && !fs.existsSync(APP)) await install(guide);
  if (Platform.MAC) await openInBackground(APP);
  for (let tries = 0; tries < START_TRIES && !(await isRunning()); tries++) await guide.rest(START_PAUSE);
  if (Ollama.last().running) return;
  throw new Error(
    Platform.MAC
      ? 'Ollama did not start. Open it once from Applications, then try again.'
      : 'Ollama is not running. Choose “I will do it” to see how to install it.',
  );
}

async function downloadModel(id: string, guide: Guide) {
  const needed = sizeOf(id) + SPARE_GB;
  if (!(await hasRoomFor(needed)))
    throw new Error(`There is not enough free disk space. The model needs about ${Math.round(needed)} GB.`);
  Ollama.download(id);
  guide.onStop(() => Ollama.stopDownload());
  for (;;) {
    await guide.rest(1000);
    const { pull } = await Ollama.state();
    if (pull?.error) throw new Error('The download stopped. Try again and it carries on where it was.');
    if (!pull) break;
    guide.progress(pull.done, pull.total);
  }
  if (!(await Ollama.look(true)).models.some(model => model.id === id))
    throw new Error('The model did not arrive. Try again.');
}

async function askFirstQuestion(id: string, guide: Guide) {
  const model = await Ollama.withRoom(id);
  const response = await fetch(`${Ollama.BASE}/api/generate`, {
    method: 'POST',
    body: JSON.stringify({ model, prompt: 'Say hello in one word.', stream: false }),
    signal: AbortSignal.any([guide.signal, AbortSignal.timeout(ANSWER_TIME)]),
  });
  if (!response.ok)
    throw new Error('The model did not answer. Close some apps to free memory, then try again.');
}

function useModel(id: string) {
  useLocal(id);
  rememberBrain('local');
}

export const local: Plan = {
  auto: () => {
    const id = localPick();
    if (!id) return '';
    const size = Math.round(sizeOf(id));
    return ['Install Ollama', `Download the model, ${size} GB`, 'Ask it a first question'];
  },
  none: 'Choose Claude or a key here: a model of its own needs at least 12 GB of memory.',
  hand: ['Install Ollama from ollama.com and open it', 'Paste this into Terminal', 'Come back here'],
  cmd: () => `ollama pull ${localPick() || 'qwen3:8b'}`,
  note: () => `Slower than Claude, but nothing leaves ${HERE}.`,
  async run(guide) {
    const id = localPick();
    await startOllama(guide);
    guide.step(1);
    if (!Ollama.last().models.some(model => model.id === id)) await downloadModel(id, guide);
    guide.step(2);
    await askFirstQuestion(id, guide);
    useModel(id);
  },
  async check() {
    const { models } = await Ollama.look(true);
    const found =
      models.find(model => model.id === localPick()) || models.find(model => model.tools && model.thinks);
    if (found) useModel(found.id);
  },
};
