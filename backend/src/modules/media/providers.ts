import type { Kind, Provider, ProviderId } from './types.ts';

export const PROVIDERS: Record<string, Provider> & Record<ProviderId, Provider> = {
  openai: {
    name: 'OpenAI',
    keyUrl: 'https://platform.openai.com/api-keys',
    image: 'gpt-image-1',
    video: 'sora-2',
    note: 'Images with GPT Image, videos with Sora',
  },
  google: {
    name: 'Google Gemini',
    keyUrl: 'https://aistudio.google.com/apikey',
    image: 'gemini-2.5-flash-image',
    video: 'veo-3.0-fast-generate-001',
    note: 'Images with Gemini, videos with Veo',
  },
  fal: {
    name: 'fal',
    keyUrl: 'https://fal.ai/dashboard/keys',
    image: 'fal-ai/flux-pro/v1.1',
    video: 'fal-ai/kling-video/v2.1/standard/text-to-video',
    note: 'Flux images, Kling, Veo, Wan and more videos',
  },
  replicate: {
    name: 'Replicate',
    keyUrl: 'https://replicate.com/account/api-tokens',
    image: 'black-forest-labs/flux-1.1-pro',
    video: 'minimax/video-01',
    note: 'Any image or video model on Replicate',
  },
};
export const ORDER: Record<Kind, ProviderId[]> = {
  image: ['openai', 'google', 'fal', 'replicate'],
  video: ['google', 'openai', 'fal', 'replicate'],
};
