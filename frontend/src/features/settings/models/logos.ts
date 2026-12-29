import type { Brain, BrainWish } from '@shared/models.ts';
import { SERVICES } from '../serviceLogos.ts';

const MAKERS: [name: RegExp, logo: string][] = [
  [/qwen/i, 'Qwen'],
  [/gpt|^o\d/i, 'OpenAI'],
  [/gem(ma|ini)/i, 'Google Gemini'],
  [/grok/i, 'xAI'],
  [/claude|opus|sonnet|haiku/i, 'Anthropic'],
];

export const serviceLogo = (service: string) => SERVICES[service] ?? service;
export const makerLogo = (model: string) =>
  MAKERS.find(([name]) => name.test(model))?.[1] ?? model.replace(/^./, first => first.toUpperCase());

export function brainLogo({ via, model, provider = '' }: Brain | BrainWish) {
  if (via === 'plan') return 'Claude';
  if (via === 'key') return serviceLogo(provider);
  return via === 'server' ? 'LM Studio' : makerLogo(model);
}
