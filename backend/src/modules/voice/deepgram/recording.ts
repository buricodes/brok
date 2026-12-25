import type { HeardFile, HeardWord, SpokenRun } from '../types.ts';
import { call } from './api.ts';

const MEETING_PIECE_MS = 180_000;

const bestOf = (heard: HeardFile) => heard.results?.channels?.[0]?.alternatives?.[0];

export async function transcribe(sound: Buffer<ArrayBuffer>, mimeType?: string, language?: string) {
  const query = new URLSearchParams({ model: 'nova-3', smart_format: 'true' });
  const spoken = language && language !== 'auto' ? language.split('-')[0]! : '';
  if (spoken) query.set('language', spoken);
  else query.set('detect_language', 'true');
  if (!spoken || spoken === 'en')
    for (const term of (await import('../vocabulary.ts')).terms('')) query.append('keyterm', term);
  const response = await call(`/v1/listen?${query}`, {
    method: 'POST',
    headers: { 'content-type': (mimeType || 'audio/wav').split(';')[0]! },
    body: sound,
  });
  return String(bestOf((await response.json()) as HeardFile)?.transcript ?? '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function bySpeaker(words: HeardWord[]) {
  const runs: SpokenRun[] = [];
  for (const word of words) {
    const speaker = word.speaker ?? 0;
    const last = runs.at(-1);
    const text = word.punctuated_word || word.word;
    if (last?.sp === speaker) {
      last.text += ' ' + text;
      last.end = word.end;
    } else runs.push({ sp: speaker, at: word.start, end: word.end, text });
  }
  return runs;
}

export async function hearRaw(sound: Buffer<ArrayBuffer>, rate: number) {
  const query = new URLSearchParams({
    model: 'nova-3',
    language: 'en',
    smart_format: 'true',
    diarize: 'true',
    encoding: 'linear16',
    sample_rate: String(rate),
    channels: '1',
  });
  const response = await call(`/v1/listen?${query}`, {
    method: 'POST',
    headers: { 'content-type': 'application/octet-stream' },
    body: sound,
    signal: AbortSignal.timeout(MEETING_PIECE_MS),
  });
  return bySpeaker(bestOf((await response.json()) as HeardFile)?.words ?? []);
}
