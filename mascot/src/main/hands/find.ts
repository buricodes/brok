import type { Result, Tools } from './types.ts';

const WHY: Record<string, string> = {
  none: 'is not in this window. Lists that load while scrolling only hold what was loaded, so scroll first or try other words',
  stuck: 'is in this window but could not be brought into view. Scroll to it',
};

export async function findText({ ask, job }: Tools, { text }: { text: string }): Result {
  const found = await ask('reveal', { pid: job.workingIn.pid, text });
  if (!found.error) return found;
  const why = WHY[found.error];
  return { error: why ? `“${text}” ${why}.` : found.error };
}
