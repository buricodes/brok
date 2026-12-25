import { listModels } from '../../models/index.ts';
import { serviceOf } from './services.ts';
import { read } from './store.ts';

const LASTS_MS = 10 * 60_000;
const NOT_FOR_TALKING =
  /embed|whisper|tts|dall-e|image|audio|realtime|moderation|transcribe|sora|veo|guard|rerank|aqa/i;
const listed = new Map<string, { at: number; models: string[] }>();

export async function models(id: string) {
  const { name } = serviceOf(id);
  const kept = listed.get(id);
  if (kept && Date.now() - kept.at < LASTS_MS) return kept.models;
  const key = read(id);
  if (!key) throw new Error(`Add a ${name} key first.`);
  const all = await listModels({ provider: id, key });
  const forTalking = all.filter(model => !NOT_FOR_TALKING.test(model));
  listed.set(id, { at: Date.now(), models: forTalking });
  return forTalking;
}
