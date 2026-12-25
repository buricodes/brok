import type { LocalModel, OllamaLook } from '../types.ts';

export const BASE = process.env.BROK_OLLAMA || 'http://127.0.0.1:11434';

const ANSWER_WITHIN = 4000;
const LOOK_AGAIN_AFTER = 5000;
const BYTES_PER_GB = 1e9;
const PROBLEM_MAX = 160;
const MADE_BY_BROK = /^brok-/;

interface ListedModel {
  name: string;
  size: number;
  capabilities?: string[];
}

export async function ask<Reply>(address: string, body?: object, within = ANSWER_WITHIN): Promise<Reply> {
  const response = await fetch(BASE + address, {
    method: body ? 'POST' : 'GET',
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(within),
  });
  if (!response.ok) {
    const problem = (await response.text()).slice(0, PROBLEM_MAX);
    throw new Error(`Ollama said ${response.status}: ${problem}`);
  }
  return response.json();
}

const toLocalModel = ({ name, size, capabilities }: ListedModel): LocalModel => ({
  id: name,
  gb: Number((size / BYTES_PER_GB).toFixed(1)),
  tools: (capabilities ?? ['tools']).includes('tools'),
  thinks: !(capabilities ?? []).includes('embedding'),
});

const NOTHING = { running: false, version: '', models: [] };
let seen: OllamaLook = { at: 0, ...NOTHING };

export async function look(isFresh = false) {
  if (!isFresh && Date.now() - seen.at < LOOK_AGAIN_AFTER) return seen;
  try {
    const [{ version }, listed] = await Promise.all([
      ask<{ version: string }>('/api/version'),
      ask<{ models?: ListedModel[] }>('/api/tags'),
    ]);
    const models = (listed.models ?? []).filter(model => !MADE_BY_BROK.test(model.name)).map(toLocalModel);
    seen = { at: Date.now(), running: true, version, models };
  } catch {
    seen = { at: Date.now(), ...NOTHING };
  }
  return seen;
}
export const last = () => seen;
