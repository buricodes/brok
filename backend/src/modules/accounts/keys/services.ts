import { KEY_SERVICES as SERVICES } from '../../../../shared/keyServices.ts';

export { SERVICES };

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
