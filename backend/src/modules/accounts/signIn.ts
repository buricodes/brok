import type { ChildProcess } from 'node:child_process';
import * as Config from '../../config/config.ts';
import { rid } from '../../lib/store.ts';
import { startSignIn } from './askClaude.ts';
import { makeFolder, removeFolder, signedInHere } from './folders.ts';
import { forgetStatus, statusOf } from './status.ts';

const GIVE_UP_MS = 10 * 60_000;
const running = new Map<string, ChildProcess>();

export const signingIn = () => [...running.keys()];

async function isKnownAlready(id: string, email: string) {
  const others = signedInHere().filter(other => other !== id);
  const emails = await Promise.all(others.map(async other => (await statusOf(other)).email));
  return emails.includes(email);
}
async function finishSignIn(id: string) {
  running.delete(id);
  forgetStatus(id);
  const { loggedIn, email } = await statusOf(id);
  const isDouble = loggedIn && email && (await isKnownAlready(id, email));
  if (!loggedIn || isDouble) removeFolder(id);
}

export function add() {
  const program = Config.claudeBin();
  if (!program) throw new Error('Claude Code is not installed');
  const id = rid('acct_');
  makeFolder(id);
  const child = startSignIn(program, id);
  const timer = setTimeout(() => child.kill(), GIVE_UP_MS);
  running.set(id, child);
  child.on('error', () => {});
  child.on('close', () => {
    clearTimeout(timer);
    return finishSignIn(id);
  });
  return id;
}
export function cancelSignIn(id: string) {
  running.get(id)?.kill();
}
