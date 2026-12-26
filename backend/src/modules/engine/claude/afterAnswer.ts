import * as Transcript from '../../../lib/transcript.ts';
import { endPrograms, isWrapper, serverPorts, tree } from '../quickAnswer/index.ts';
import type { Program } from '../quickAnswer/index.ts';
import type { ClaudeInput } from './input.ts';
import type { ClaudeReading } from './reading.ts';

interface Answered {
  name: string;
  transcript: string;
  child: { pid?: number; kill: (signal?: NodeJS.Signals) => unknown };
  input: ClaudeInput;
  reading: ClaudeReading;
  keepsServers: boolean;
}

const LOOK_AGAIN_MS = Number(process.env.BROK_AFTER_ANSWER_MS) || 3000;
const LOOKS_BEFORE_LETTING_GO = 40;
const BUSY_PROCESSOR = 5;

const isBusy = (programs: Program[]) => programs.reduce((sum, { cpu }) => sum + cpu, 0) >= BUSY_PROCESSOR;
const pause = () => new Promise(resolve => setTimeout(resolve, LOOK_AGAIN_MS));

function tellAboutServers({ name, transcript }: Answered, ports: number[]) {
  const places = ports.map(port => `localhost:${port}`).join(' and ');
  Transcript.append(transcript, {
    kind: 'notice',
    text: `${places} keeps running, so you can open it. Ask ${name} to stop it when you are done.`,
  });
}

function letGo(answered: Answered, programs: Program[], ports: number[]) {
  if (answered.keepsServers) tellAboutServers(answered, ports);
  else endPrograms(programs, 'SIGTERM');
  answered.child.kill('SIGKILL');
}

export async function afterAnswer(answered: Answered) {
  const { child, input, reading } = answered;
  const answer = reading.result;
  const isOver = () => !input.isOpen || !reading.isResting || reading.result !== answer;
  let quietLooks = 0;
  while (!isOver()) {
    const programs = await tree(child.pid);
    if (isOver()) return;
    if (!programs.some(({ cmd }) => !isWrapper(cmd))) return input.closeWhenRead(() => reading.lastActivity);
    const ports = await serverPorts(programs);
    if (isOver()) return;
    quietLooks = ports.length && !isBusy(programs) ? quietLooks + 1 : 0;
    if (quietLooks >= LOOKS_BEFORE_LETTING_GO) return letGo(answered, programs, ports);
    await pause();
  }
}
