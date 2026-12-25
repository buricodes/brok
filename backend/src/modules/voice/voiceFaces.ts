import fs from 'node:fs';
import path from 'node:path';
import * as Platform from '../../lib/platform.ts';
import * as Deepgram from './deepgram.ts';

const FOLDER = path.join(Platform.DATA, 'voice-faces');
const PICTURE_HOST = 'cdn.sanity.io';
const SIZE = 144;
const DOWNLOAD_MS = 15_000;
const RETRY_AFTER_MS = 10 * 60_000;

const failedAt = new Map<string, number>();
const downloads = new Map<string, Promise<string | null>>();

const isVoice = (id: string | null): id is string => /^(aura-2|flux)-[a-z]+-en$/.test(id || '');

async function download(id: string, file: string) {
  const url = new URL((await Deepgram.pictureOf(id))!);
  if (url.protocol !== 'https:' || url.host !== PICTURE_HOST) return null;
  url.search = `?w=${SIZE}&h=${SIZE}&fit=crop&fm=jpg&q=85`;
  const response = await fetch(url, { signal: AbortSignal.timeout(DOWNLOAD_MS), redirect: 'error' });
  if (!response.ok || !response.headers.get('content-type')?.startsWith('image/jpeg')) return null;
  const picture = Buffer.from(await response.arrayBuffer());
  fs.mkdirSync(FOLDER, { recursive: true });
  fs.writeFileSync(file + '.part', picture);
  fs.renameSync(file + '.part', file);
  return file;
}

const startDownload = (id: string, file: string) =>
  download(id, file)
    .catch(() => null)
    .finally(() => downloads.delete(id));

export async function face(id: string | null) {
  if (!isVoice(id)) return null;
  const file = path.join(FOLDER, id + '.jpg');
  if (fs.existsSync(file)) return file;
  if (Date.now() - (failedAt.get(id) || 0) < RETRY_AFTER_MS) return null;
  if (!downloads.has(id)) downloads.set(id, startDownload(id, file));
  const picture = await downloads.get(id);
  if (!picture) failedAt.set(id, Date.now());
  return picture;
}
