import type { KeyService } from '../types.ts';

export const SERVICES: KeyService[] = [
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
const SHAPES: [RegExp, string][] = [
  [/^sk-ant-/, 'anthropic'],
  [/^sk-or-/, 'openrouter'],
  [/^AIza/, 'google'],
  [/^gsk_/, 'groq'],
  [/^xai-/, 'xai'],
  [/^r8_/, 'replicate'],
  [/^[0-9a-f]{32,}$/i, 'deepgram'],
  [/^[0-9a-f-]{20,}:/i, 'fal'],
  [/^sk-/, 'openai'],
];

export function serviceOf(id: string) {
  const service = SERVICES.find(known => known.id === id);
  if (!service) throw new Error('Unknown service');
  return service;
}
export const whose = (key: string): string | null =>
  (SHAPES.find(([shape]) => shape.test(key)) ?? [])[1] ?? null;
