import fs from 'node:fs';
import path from 'node:path';
import * as Platform from '../../../lib/platform.ts';
import { db, now, save } from '../../../lib/store.ts';
import * as Transcript from '../../../lib/transcript.ts';
import { nameOfBot } from '../repository.ts';
import type { Lighter, Routine } from '../types.ts';

const FOLDER = path.join(Platform.DATA, 'lighter');
const SEEN_KEPT = 6000;
const ENDINGS = { script: 'py', seen: 'seen.json' };

const fileFor = (id: string, kind: keyof typeof ENDINGS) => path.join(FOLDER, `${id}.${ENDINGS[kind]}`);

export const hasScript = ({ id }: Routine) => fs.existsSync(fileFor(id, 'script'));
export const readScript = ({ id }: Routine) => fs.readFileSync(fileFor(id, 'script'), 'utf8');
export function writeScript({ id }: Routine, script: string) {
  fs.mkdirSync(FOLDER, { recursive: true });
  fs.writeFileSync(fileFor(id, 'script'), script);
}
export function forgetScript(id: string) {
  fs.rmSync(fileFor(id, 'script'), { force: true });
  fs.rmSync(fileFor(id, 'seen'), { force: true });
}

export function readSeen({ id }: Routine): string[] {
  try {
    return JSON.parse(fs.readFileSync(fileFor(id, 'seen'), 'utf8'));
  } catch {
    return [];
  }
}
export function addSeen(routine: Routine, ids: string[]) {
  const seen = [...new Set([...readSeen(routine), ...ids])].slice(-SEEN_KEPT);
  fs.mkdirSync(FOLDER, { recursive: true });
  fs.writeFileSync(fileFor(routine.id, 'seen'), JSON.stringify(seen));
}

export function setLighter(routine: Routine, news: Lighter) {
  routine.lighter = { ...routine.lighter, ...news, at: now() };
  save();
  Transcript.emitStateChanged(routine.agentId, ['savings']);
}

export const isUnderWay = ({ lighter }: Routine) =>
  lighter?.status === 'writing' || lighter?.status === 'trial';
export const botOf = ({ agentId }: Routine) => nameOfBot(agentId, 'The Bot');

export const writingChat = ({ id }: Routine) => `lighter:${id}`;
export function forgetWritingChat(routine: Routine) {
  delete db.transcripts[writingChat(routine)];
}
