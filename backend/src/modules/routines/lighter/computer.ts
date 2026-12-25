import fs from 'node:fs';
import path from 'node:path';
import * as BotComputer from '../../computers/index.ts';
import type { Routine } from '../types.ts';
import { parseItems } from './items.ts';
import { botOf } from './repository.ts';

interface Ran {
  ok: boolean;
  code: number | string;
  out: string;
  err: string;
}
type RunOnComputer = (
  agentId: string,
  command: string[],
  options: { input?: string | Buffer; ms?: number },
) => Promise<Ran>;

export const MOST_MINUTES = 4;
const MOST_SECONDS = MOST_MINUTES * 60;
const SECONDS_TO_END = 15;
const COPY_TIME = 20_000;
const HOLD_EVERY = 30_000;
const TOOK_TOO_LONG = 124;
const LINES_OF_ERROR = 4;
const LONGEST_ERROR = 1200;
const HELPER = path.join(import.meta.dirname, 'boxweb.py');

const runInside = ({ agentId }: Routine, command: string, options: { input?: string | Buffer; ms: number }) =>
  (BotComputer.exec as RunOnComputer)(agentId, ['bash', '-c', command], options);

async function copyOver(routine: Routine, name: string, input: string | Buffer) {
  const command = `mkdir -p ~/.brok && cat > ~/.brok/${name}`;
  const copied = await runInside(routine, command, { input, ms: COPY_TIME });
  if (!copied.ok) throw new Error(`The script could not be copied to ${botOf(routine)}'s computer.`);
}

function problemOf({ code, err }: Ran) {
  if (code === TOOK_TOO_LONG) return `It took longer than ${MOST_MINUTES} minutes.`;
  const lastLines = err.trim().split('\n').slice(-LINES_OF_ERROR).join('\n');
  return (lastLines || 'It stopped with an error.').slice(0, LONGEST_ERROR);
}

export async function runScript(routine: Routine, script: string) {
  const { agentId } = routine;
  if (!(await BotComputer.ensure(agentId))) throw new Error(`${botOf(routine)}'s computer did not start.`);
  BotComputer.hold(agentId);
  await copyOver(routine, 'brokweb.py', fs.readFileSync(HELPER));
  await copyOver(routine, 'fetch.py', script);
  const holding = setInterval(() => BotComputer.hold(agentId), HOLD_EVERY);
  const command = `cd ~/.brok && timeout -k 5 ${MOST_SECONDS} python3 fetch.py`;
  const ran = await runInside(routine, command, { ms: (MOST_SECONDS + SECONDS_TO_END) * 1000 }).finally(() =>
    clearInterval(holding),
  );
  if (!ran.ok) throw new Error(problemOf(ran));
  return parseItems(ran.out);
}
