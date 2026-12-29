import * as Config from '../../config/config.ts';
import * as Found from './found/index.ts';
import type { Awake, Wanted } from './found/types.ts';
import type { Brain } from './types.ts';

export interface Provider {
  name: string;
  base: string;
  anthropic?: boolean;
  noKey?: boolean;
  isTextOnly?: boolean;
  wake?: (wanted: Wanted) => Promise<Awake>;
  send?: typeof Found.patientFetch;
}
interface ModelsAsked {
  provider: string;
  key?: string;
  baseUrl?: string;
}
interface ListedModel {
  id?: string;
  name?: string;
}

const ANTHROPIC_VERSION = '2023-06-01';

export const PROVIDERS: Record<string, Provider> = {
  openai: { name: 'OpenAI', base: 'https://api.openai.com/v1' },
  anthropic: { name: 'Anthropic', base: 'https://api.anthropic.com/v1', anthropic: true },
  openrouter: { name: 'OpenRouter', base: 'https://openrouter.ai/api/v1' },
  xai: { name: 'xAI', base: 'https://api.x.ai/v1' },
  google: { name: 'Google Gemini', base: 'https://generativelanguage.googleapis.com/v1beta/openai' },
  groq: { name: 'Groq', base: 'https://api.groq.com/openai/v1' },
  deepseek: { name: 'DeepSeek', base: 'https://api.deepseek.com/v1' },
  mistral: { name: 'Mistral', base: 'https://api.mistral.ai/v1' },
  ollama: { name: 'Ollama (local)', base: 'http://127.0.0.1:11434/v1', noKey: true },
  custom: { name: 'Custom (OpenAI-compatible)', base: '', noKey: true },
};

const FOUND: Provider = {
  name: 'The model on this computer',
  base: '',
  noKey: true,
  isTextOnly: true,
  wake: Found.wake,
  send: Found.patientFetch,
};

export function providerOf(brain: Brain = Config.get()): Provider {
  if (brain.apiProvider === 'found') return FOUND;
  const provider = PROVIDERS[brain.apiProvider || 'openai']!;
  const base = brain.apiProvider === 'custom' ? brain.apiBaseUrl : provider?.base;
  return { ...provider, base: base || brain.apiBaseUrl! };
}

export function headersFor(provider: Provider, key: string | undefined): Record<string, string> {
  if (provider.anthropic) return { 'x-api-key': key!, 'anthropic-version': ANTHROPIC_VERSION };
  return key ? { authorization: `Bearer ${key}` } : {};
}

export async function listModels({ provider: id, key, baseUrl }: ModelsAsked): Promise<string[]> {
  const provider: Provider = { ...PROVIDERS[id]! };
  if (id === 'custom') provider.base = baseUrl!;
  const response = await fetch(`${provider.base.replace(/\/$/, '')}/models`, {
    headers: headersFor(provider, key),
  });
  if (!response.ok) {
    const problem = (await response.text()).slice(0, 200);
    throw new Error(`${provider.name} said ${response.status}: ${problem}`);
  }
  const answer = (await response.json()) as { data?: ListedModel[]; models?: ListedModel[] };
  return (answer.data ?? answer.models ?? [])
    .map(model => String(model.id ?? model.name).replace(/^models\//, ''))
    .filter(Boolean)
    .sort();
}
