import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { useSandbox } from '../helpers/sandbox.mjs';

export async function setStage() {
  const box = useSandbox();
  fs.mkdirSync(path.join(box.folder, 'temp'));
  process.env.TMPDIR = path.join(box.folder, 'temp');
  process.env.SHELL = '/bin/bash';
  box.writeDatabase({
    agents: { brok: { id: 'brok', name: 'Brok', kind: 1 }, patch: { id: 'patch', name: 'Patch', kind: 1 } },
    settings: { mainAgentId: 'brok' },
  });
  const { db } = await import('../../backend/src/lib/store.ts');
  const Folders = await import('../../backend/src/modules/folders/index.ts');
  const before = await import('../../backend/src/modules/folders/jobs/before.ts');
  const { freely } = await import('../../backend/src/modules/folders/freely/index.ts');
  const { asked } = await import('../../backend/src/modules/folders/freely/offer.ts');
  const where = await import('../../backend/src/modules/folders/where.ts');
  const home = fs.realpathSync(process.env.HOME);
  const makeProject = (name, files = { 'index.html': 'one', 'notes.txt': 'mine' }) => {
    const folder = path.join(home, 'code', name);
    for (const [file, content] of Object.entries(files)) {
      fs.mkdirSync(path.dirname(path.join(folder, file)), { recursive: true });
      fs.writeFileSync(path.join(folder, file), content);
    }
    return folder;
  };
  const cards = type =>
    (db.transcripts.patch ?? [])
      .filter(({ body }) => body.message?.type === type)
      .map(({ body }) => body.message);
  return { box, db, Folders, keepBefore: before.keepBefore, freely, asked, where, home, makeProject, cards };
}

export const edit = file => ['Edit', { file_path: file }];
export const bash = command => ['Bash', { command }];
export const until = async check => {
  for (let tries = 0; tries < 200; tries++) {
    const answer = await check();
    if (answer) return answer;
    await new Promise(resolve => setTimeout(resolve, 20));
  }
  throw new Error('it never happened');
};
export function shell(command, cwd) {
  try {
    return {
      ok: true,
      out: execFileSync('/bin/bash', ['-c', command], { cwd, encoding: 'utf8', stdio: 'pipe' }),
    };
  } catch (error) {
    return { ok: false, out: `${error.stdout}${error.stderr}`, code: error.status };
  }
}
