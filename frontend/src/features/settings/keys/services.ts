import type { KeyJob, KeyService } from '@shared/keys.ts';

export const JOBS: [job: KeyJob, name: string][] = [
  ['thinking', 'Thinking'],
  ['voice', 'Voice'],
  ['pictures', 'Pictures'],
  ['video', 'Video'],
];
export const JOB_NAMES = Object.fromEntries(JOBS) as Record<KeyJob, string>;

const KEY_SHAPES: [shape: RegExp, service: string][] = [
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

export const serviceOfKey = (key: string) => KEY_SHAPES.find(([shape]) => shape.test(key.trim()))?.[1];

export const withAddedFirst = (services: KeyService[]) => [
  ...services.filter(service => service.last4),
  ...services.filter(service => !service.last4),
];

export const MARKS_EXPLAINED =
  'One key can do several jobs. A filled mark is doing that job now, a ring means it could.';
