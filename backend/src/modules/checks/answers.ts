import type { PlaceToSee } from '../folders/index.ts';

const ANSWERS_MS = 6000;

export async function answers({ url, file }: Pick<PlaceToSee, 'url' | 'file'>) {
  if (file) return true;
  if (!url) return false;
  return fetch(String(url), { signal: AbortSignal.timeout(ANSWERS_MS), redirect: 'manual' }).then(
    () => true,
    () => false,
  );
}
