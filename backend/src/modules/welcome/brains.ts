import * as Config from '../../config/config.ts';
import { Accounts, Keys } from '../accounts/index.ts';
import { Ollama } from '../models/index.ts';

const BIG_MODEL = { id: 'gpt-oss:20b', memory: 24 };
const SMALL_MODEL = { id: 'qwen3:8b', memory: 12 };

export const THINKERS = ['anthropic', 'openai', 'google', 'openrouter', 'groq', 'xai'];
const GOOD_MODELS: Record<string, RegExp[]> = {
  openai: [/^gpt-5(\.\d+)?$/, /^gpt-5(\.\d+)?-mini$/, /^gpt-4\.1$/, /^gpt-4o$/],
  google: [/^gemini-[\d.]+-pro$/, /^gemini-[\d.]+-flash$/],
  openrouter: [/^anthropic\/claude-sonnet/, /^openai\/gpt-5/],
  groq: [/^openai\/gpt-oss-120b$/, /llama.*70b/],
  xai: [/^grok-4/, /^grok/],
};

export async function signedInAccount() {
  const { accounts } = await Accounts.list();
  return accounts.find(account => account.kind !== 'key' && account.status.loggedIn);
}

async function useAnthropicKey() {
  if (Config.claudeBin()) await Accounts.select(Accounts.accountForKey(Keys.read('anthropic')));
  else Config.set({ agentMode: 'api' });
}

export async function useKey(id: string) {
  if (id === 'anthropic') return useAnthropicKey();
  const models: string[] = await Keys.models(id);
  const newestGood = (GOOD_MODELS[id] || []).map(good => models.filter(name => good.test(name)).at(-1));
  const model = newestGood.find(Boolean) || models[0];
  if (!model) throw new Error('That key works, but it has no models to use.');
  Config.set({ apiProvider: id, apiModel: model, apiKey: Keys.read(id), agentMode: 'api' });
}

export const useLocal = (id: string) =>
  void Config.set({ apiProvider: 'ollama', apiModel: id, agentMode: 'api' });

export function localPick() {
  const memory = Number(process.env.BROK_MEM_GB) || Config.machine().memGB;
  if (memory >= BIG_MODEL.memory) return BIG_MODEL.id;
  return memory >= SMALL_MODEL.memory ? SMALL_MODEL.id : '';
}
export const sizeOf = (id: string) => Ollama.CATALOGUE.find(model => model.id === id)?.gb || 0;

export function readyBrain(isSignedIn: boolean) {
  if (Config.mode() === 'claude') {
    if (Accounts.isKey(Accounts.currentId())) return 'key';
    return isSignedIn ? 'claude' : '';
  }
  if (!Config.apiReady()) return '';
  return Config.get().apiProvider === 'ollama' ? 'local' : 'key';
}
