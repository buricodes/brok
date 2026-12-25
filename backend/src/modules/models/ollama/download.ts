import { BASE, look } from './server.ts';

interface Download {
  id: string;
  done: number;
  total: number;
  speed: number;
  error: string;
  stopper: AbortController;
}
interface DownloadNews {
  error?: string;
  digest?: string;
  total?: number;
  completed?: number;
}

const MODEL_NAME = /^[\w./:-]{2,80}$/;
const PROBLEM_MAX = 160;
const MEASURE_SPEED_EVERY = 2000;

let current: Download | null = null;

export function currentDownload() {
  if (!current) return null;
  const { id, done, total, speed, error } = current;
  return { id, done, total, speed, error };
}

async function* readLines(response: Response) {
  const decoder = new TextDecoder();
  let waiting = '';
  for await (const chunk of response.body!) {
    waiting += decoder.decode(chunk, { stream: true });
    const lines = waiting.split('\n');
    waiting = lines.pop()!;
    yield* lines.filter(line => line.trim());
  }
}

async function follow(download: Download) {
  const response = await fetch(`${BASE}/api/pull`, {
    method: 'POST',
    body: JSON.stringify({ model: download.id }),
    signal: download.stopper.signal,
  });
  if (!response.ok) throw new Error((await response.text()).slice(0, PROBLEM_MAX));
  const layers = new Map<string, { total: number; done: number }>();
  let measured = { at: Date.now(), done: 0 };
  for await (const line of readLines(response)) {
    const news: DownloadNews = JSON.parse(line);
    if (news.error) throw new Error(news.error);
    if (!news.digest) continue;
    layers.set(news.digest, { total: news.total || 0, done: news.completed || 0 });
    download.total = [...layers.values()].reduce((sum, layer) => sum + layer.total, 0);
    download.done = [...layers.values()].reduce((sum, layer) => sum + layer.done, 0);
    const passed = Date.now() - measured.at;
    if (passed <= MEASURE_SPEED_EVERY) continue;
    download.speed = Math.max(0, ((download.done - measured.done) / passed) * 1000);
    measured = { at: Date.now(), done: download.done };
  }
}

function forget(download: Download) {
  if (current === download) current = null;
}

export function download(id: string) {
  if (!MODEL_NAME.test(id || '')) throw new Error('That is not a model name.');
  if (current && !current.error)
    throw new Error(`${current.id} is still downloading. Stop it first, or wait.`);
  const started: Download = { id, done: 0, total: 0, speed: 0, error: '', stopper: new AbortController() };
  current = started;
  follow(started)
    .then(
      () => forget(started),
      error => {
        if (started.stopper.signal.aborted) forget(started);
        else started.error = error.message;
      },
    )
    .finally(() => look(true));
  return { ok: true };
}

export function stopDownload() {
  current?.stopper.abort();
  current = null;
}
