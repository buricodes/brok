import * as Config from '../../../config/config.ts';
import type { SpokenVoice, Voice, VoiceModel } from '../types.ts';
import { call } from './api.ts';

export const DEFAULT_VOICE = 'flux-cole-en';
const COLE_PICTURE =
  'https://cdn.sanity.io/images/zf5tfwjf/production/bf5bfe1f89eae1609d91a6eb076575fd7dd280c4-486x486.png';

let pictures: Map<string, string | undefined> | null = null;

const isChosenByDefault = (voice: Voice) => Number(voice.id === DEFAULT_VOICE);
const isBritish = (voice: Voice) => Number(voice.accent === 'British');
const properName = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);
const isOffered = ({ canonical_name }: VoiceModel) => /^(aura-2|flux)-/.test(canonical_name);
const speaksEnglish = (model: VoiceModel) =>
  isOffered(model) && model.languages?.some(language => language.startsWith('en'));

async function loadModels(apiKey?: string) {
  const answer: { tts?: VoiceModel[] } = await call('/v1/models', {}, apiKey).then(
    response => response.json() as Promise<{ tts?: VoiceModel[] }>,
    () => ({}),
  );
  const models = answer.tts || [];
  if (models.length) pictures = new Map(models.map(model => [model.canonical_name, model.metadata?.image]));
  return models;
}

export async function pictureOf(id: string) {
  if (id === DEFAULT_VOICE) return COLE_PICTURE;
  if (!pictures) await loadModels();
  return pictures?.get(id);
}

const nameOf = (model: VoiceModel) => properName(model.name || model.canonical_name.split('-').at(-2)!);

export async function everyVoice(): Promise<SpokenVoice[]> {
  const cole = { id: DEFAULT_VOICE, name: 'Cole', language: 'en', tone: 'masculine' };
  const models = (await loadModels()).filter(model => isOffered(model) && model.canonical_name !== cole.id);
  const voices = models.map(model => ({
    id: model.canonical_name,
    name: nameOf(model),
    language: model.canonical_name.split('-').at(-1)!,
    tone: model.metadata?.tags?.find(tag => /^(masculine|feminine)$/.test(tag)) ?? '',
  }));
  return [cole, ...voices];
}

function describe(model: VoiceModel): Voice {
  const name = nameOf(model);
  const accent = model.metadata?.accent;
  return { id: model.canonical_name, name: `${name} (${accent || 'English'})`, accent: accent || '' };
}

const byPreference = (a: Voice, b: Voice) =>
  isChosenByDefault(b) - isChosenByDefault(a) || isBritish(b) - isBritish(a) || a.name.localeCompare(b.name);

export async function check(apiKey: string | undefined): Promise<{ voices: Voice[] }> {
  if (!apiKey) throw new Error('Paste a Deepgram API key first.');
  await call('/v1/projects', {}, apiKey);
  const models = await loadModels(apiKey);
  const voices = models.filter(speaksEnglish).map(describe).sort(byPreference);
  if (!voices.some(voice => voice.id === DEFAULT_VOICE))
    voices.unshift({ id: DEFAULT_VOICE, name: 'Cole (fastest)', accent: '' });
  return { voices };
}

export function chosenVoice(wanted: string | undefined) {
  if (/^(aura|flux)-[\w-]+$/.test(wanted || '')) return wanted!;
  return Config.get().deepgramVoice || DEFAULT_VOICE;
}
