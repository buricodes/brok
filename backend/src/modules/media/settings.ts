import * as Config from '../../config/config.ts';
import { check, keyOf, storeKey } from './keys.ts';
import { ORDER, PROVIDERS } from './providers.ts';
import type { Kind, MediaChange, MediaSettings } from './types.ts';

const LONGEST_MODEL_NAME = 120;
const KINDS = ['image', 'video'];

const settings = (): MediaSettings => Config.get().media || {};
export const chosenModel = (name: string) => settings().models?.[name];
export const modelOf = (provider: string, kind: Kind) =>
  chosenModel(`${provider}.${kind}`) || PROVIDERS[provider]![kind];
export const modelsOf = (provider: string) => ({
  image: modelOf(provider, 'image'),
  video: modelOf(provider, 'video'),
});

export function chosenProvider(kind: Kind) {
  const chosen = settings()[kind];
  return chosen === 'auto' ? '' : chosen;
}
export const firstWithKey = (kind: Kind) => ORDER[kind].find(keyOf);

const makerOf = (kind: Kind) =>
  chosenProvider(kind) || firstWithKey(kind) || (kind === 'image' ? 'free' : '');
export const current = () => ({ image: makerOf('image'), video: makerOf('video') });

export const state = () => ({
  canEdit: Object.keys(PROVIDERS).some(id => !!keyOf(id)),
  image: settings().image || 'auto',
  video: settings().video || 'auto',
  providers: Object.entries(PROVIDERS).map(([id, provider]) => ({
    id,
    ...provider,
    hasKey: !!keyOf(id),
    imageModel: modelOf(id, 'image'),
    videoModel: modelOf(id, 'video'),
  })),
});

const isChoice = (choice: string, kind: Kind) =>
  choice === 'auto' || (kind === 'image' && choice === 'free') || !!PROVIDERS[choice];

function withModels(before: Record<string, string> = {}, given: Record<string, unknown>) {
  const models = { ...before };
  for (const [name, value] of Object.entries(given)) {
    const [provider, kind] = name.split('.') as [string, Kind];
    if (!PROVIDERS[provider] || !KINDS.includes(kind)) continue;
    const model = String(value || '').trim();
    if (model && model !== PROVIDERS[provider]![kind]) models[name] = model.slice(0, LONGEST_MODEL_NAME);
    else delete models[name];
  }
  return models;
}

export function setPrefs({ image, video, models }: MediaChange) {
  const media = { ...settings() };
  if (image !== undefined) {
    if (!isChoice(image, 'image')) throw new Error('Unknown image provider');
    media.image = image;
  }
  if (video !== undefined) {
    if (!isChoice(video, 'video')) throw new Error('Unknown video provider');
    media.video = video;
  }
  if (models) media.models = withModels(media.models, models);
  Config.set({ media });
  return state();
}

export async function setKey(provider: string, value: unknown) {
  if (!PROVIDERS[provider]) throw new Error('Unknown provider');
  const key = String(value || '').trim();
  if (key) await check(provider, key);
  storeKey(provider, key);
  return state();
}
