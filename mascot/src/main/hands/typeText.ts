import { wait } from '../lib/wait.ts';
import { lendClipboard } from './clipboard.ts';
import { BUSY } from './limits.ts';
import type { Typing } from './schema.ts';
import type { Result, Tools } from './types.ts';

const MODIFIER = /\b(cmd|command|ctrl|control|alt|option)\b/i;
const TYPED_AT_MOST = 180;
const SELECTED_AFTER_MS = 40;

async function typeInFront({ ask, job }: Tools, { text, replace, html }: Typing): Result {
  const problem = await job.ready();
  if (problem) return problem;
  const field = await ask('focused', { pid: job.workingIn.pid });
  if (field.secure || field.secureInput) return { error: 'secure' };
  if (replace) {
    await ask('key', { keys: 'cmd+a' });
    await wait(SELECTED_AFTER_MS);
  }
  const late = job.check();
  if (late) return late;
  if (html || text.length > TYPED_AT_MOST || /[\n\t]/.test(text))
    return lendClipboard({ text, html }, () => ask('key', { keys: 'cmd+v' }));
  const result = await ask('type', { text });
  return result.cut
    ? { error: `${BUSY} Only the first ${result.typed} of ${text.length} characters went in.`, cut: true }
    : result;
}

export async function typeText(tools: Tools, typing: Typing): Result {
  const { ask, job } = tools;
  if (typing.html) return job.inFront(() => typeInFront(tools, typing));
  const problem = await job.besideUser();
  if (problem) return problem;
  const into = typing.n ?? job.softFocus;
  const result = await ask('typeInto', {
    pid: job.workingIn.pid,
    text: typing.text,
    replace: !!typing.replace,
    ...(into === null ? {} : { n: into }),
  });
  if (result.error !== 'front') return result;
  return job.inFront(() => typeInFront(tools, { ...typing, html: undefined }));
}

export async function pressKeys({ ask, job }: Tools, { keys }: { keys: string }): Result {
  if (MODIFIER.test(keys)) return job.inFront(async () => (await job.ready()) || ask('key', { keys }));
  return (await job.besideUser()) || ask('key', { keys, pid: job.workingIn.pid });
}
