import type { WholePage } from '../native/types.ts';
import { OFF_LIMITS } from './limits.ts';
import type { Tools } from './types.ts';

export async function wholePage({ ask, job }: Tools): Promise<WholePage & { app?: string }> {
  const app = job.currentApp();
  if (!app) return { error: 'That app is not open any more. Look again.' };
  if (OFF_LIMITS.has(app.bundleId)) return { error: 'That app holds passwords and is off limits.' };
  job.wakeful.note(app);
  job.pointer.feel('read');
  return { ...(await ask('page', { pid: app.pid })), app: app.name };
}
