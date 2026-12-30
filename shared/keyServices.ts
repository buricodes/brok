import type { KeyService } from './keys.ts';

type KnownService = Pick<KeyService, 'id' | 'name' | 'does' | 'url'>;

export const KEY_SERVICES: KnownService[] = [
  {
    id: 'anthropic',
    name: 'Anthropic',
    does: ['thinking'],
    url: 'https://console.anthropic.com/settings/keys',
  },
  { id: 'deepgram', name: 'Deepgram', does: ['voice'], url: 'https://console.deepgram.com' },
  {
    id: 'google',
    name: 'Google Gemini',
    does: ['thinking', 'pictures', 'video'],
    url: 'https://aistudio.google.com/apikey',
  },
  {
    id: 'openai',
    name: 'OpenAI',
    does: ['thinking', 'pictures', 'video'],
    url: 'https://platform.openai.com/api-keys',
  },
  { id: 'openrouter', name: 'OpenRouter', does: ['thinking'], url: 'https://openrouter.ai/settings/keys' },
  { id: 'groq', name: 'Groq', does: ['thinking'], url: 'https://console.groq.com/keys' },
  { id: 'xai', name: 'xAI', does: ['thinking'], url: 'https://console.x.ai' },
  { id: 'fal', name: 'fal', does: ['pictures', 'video'], url: 'https://fal.ai/dashboard/keys' },
  {
    id: 'replicate',
    name: 'Replicate',
    does: ['pictures', 'video'],
    url: 'https://replicate.com/account/api-tokens',
  },
];
