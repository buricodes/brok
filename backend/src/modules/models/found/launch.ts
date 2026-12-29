import { spawn, type ChildProcess } from 'node:child_process';
import crypto from 'node:crypto';
import net from 'node:net';
import path from 'node:path';
import * as Config from '../../../config/config.ts';
import { memoryNeeded } from '../ollama/catalogue.ts';
import type { OnDisk, Runnable } from './types.ts';

const KEY = crypto.randomBytes(24).toString('hex');
const ROOMY = 65_536;
const SNUG = 32_768;
const COMFORTABLE_SHARE = 0.7;
const START_WITHIN = 180_000;
const LOOK_EVERY = 300;
const LAST_WORDS_MAX = 300;
const IN_HUGGING_FACE = `${path.sep}models--`;
const ENDS_WITH_BROK = `exec 3<&0
"$@" 3<&- </dev/null &
program=$!
{ cat <&3 >/dev/null; kill "$program"; sleep 5; kill -9 "$program"; } 2>/dev/null &
watcher=$!
wait "$program"
ended=$?
kill "$watcher" 2>/dev/null
exit "$ended"`;

export interface Launched {
  id: string;
  name: string;
  child: ChildProcess;
  base: string;
  key: string;
  lastWords: string;
  usedAt: number;
  answering: number;
  hasEnded: boolean;
}

export const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export function roomFor({ gb, room }: OnDisk) {
  const isTight = memoryNeeded(gb) > Config.machine().memGB * COMFORTABLE_SHARE;
  const wanted = isTight ? SNUG : ROOMY;
  return room ? Math.min(room, wanted) : wanted;
}

const freePort = () =>
  new Promise<number>((resolve, reject) => {
    const probe = net.createServer().once('error', reject);
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address() as net.AddressInfo;
      probe.close(() => resolve(port));
    });
  });

const withoutDownloads = ({ folder }: OnDisk) => ({
  ...process.env,
  HF_HUB_OFFLINE: '1',
  ...(folder.includes(IN_HUGGING_FACE) ? { HF_HUB_CACHE: folder.split(IN_HUGGING_FACE)[0] } : {}),
});

function run({ model, program, file }: Runnable, port: number): Launched {
  const command = [file, ...program.start(model, { port, key: KEY, room: roomFor(model) })];
  const child = spawn('/bin/sh', ['-c', ENDS_WITH_BROK, 'brok-model', ...command], {
    stdio: ['pipe', 'pipe', 'pipe'],
    env: { ...withoutDownloads(model), ...program.settings?.(KEY) },
  });
  const launched: Launched = {
    id: model.id,
    name: program.nameFor?.(model) ?? model.id,
    child,
    base: `http://127.0.0.1:${port}/v1`,
    key: KEY,
    lastWords: '',
    usedAt: Date.now(),
    answering: 0,
    hasEnded: false,
  };
  const listen = (data: Buffer) => {
    launched.lastWords = (launched.lastWords + String(data)).slice(-LAST_WORDS_MAX);
  };
  const noteEnd = () => {
    launched.hasEnded = true;
  };
  child.stdout!.on('data', listen);
  child.stderr!.on('data', listen);
  child.stdin!.on('error', () => {});
  child.once('error', noteEnd);
  child.once('exit', noteEnd);
  return launched;
}

const answers = (base: string) =>
  fetch(`${base}/models`, {
    headers: { authorization: `Bearer ${KEY}` },
    signal: AbortSignal.timeout(2000),
  }).then(
    response => response.ok,
    () => false,
  );

export const end = ({ child }: Launched) => void child.stdin!.end();

export async function launch(chosen: Runnable, signal: AbortSignal) {
  const { id } = chosen.model;
  const launched = run(chosen, await freePort());
  const giveUpAt = Date.now() + START_WITHIN;
  while (!(await answers(launched.base))) {
    if (signal.aborted) {
      end(launched);
      throw signal.reason;
    }
    if (launched.hasEnded) throw new Error(`${id} could not start. ${launched.lastWords.trim()}`.trim());
    if (Date.now() > giveUpAt) {
      end(launched);
      throw new Error(`${id} took too long to start. Close some heavy apps, then try again.`);
    }
    await pause(LOOK_EVERY);
  }
  return launched;
}
