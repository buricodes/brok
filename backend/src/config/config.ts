import os from 'node:os';
import path from 'node:path';
import { agents } from './assistants.ts';
import { machine } from './machine.ts';
import { secrets, settings } from './settings.ts';

export { agents, claudeBin } from './assistants.ts';
export { machine } from './machine.ts';
export { get, set } from './settings.ts';

type Environment = Record<string, string>;

export const maxParallel = () => Number(settings.maxParallel) || machine().suggestedParallel;

let extraEnvironment = (): Environment => ({});
export const setEnvExtra = (extra: () => Environment) => {
  extraEnvironment = extra;
};
export const agentEnv = (): Environment => ({
  ...(settings.claudeConfigDir ? { CLAUDE_CONFIG_DIR: settings.claudeConfigDir } : {}),
  ...extraEnvironment(),
});
export const claudeHome = () => settings.claudeConfigDir || path.join(os.homedir(), '.claude');

export const apiReady = () => !!settings.apiModel && (!!secrets.apiKey || settings.apiProvider === 'ollama');
export const mode = () => settings.agentMode || (agents().claude ? 'claude' : 'api');

export function status() {
  const installed = agents();
  const agentReady = mode() === 'claude' ? !!installed.claude : apiReady();
  return {
    machine: machine(),
    agents: installed,
    agentReady,
    mode: mode(),
    api: {
      provider: settings.apiProvider || null,
      model: settings.apiModel || null,
      hasKey: !!secrets.apiKey,
      baseUrl: settings.apiBaseUrl || null,
    },
    voice: {
      deepgram: !!secrets.deepgramKey,
      voiceId: settings.deepgramVoice || null,
      speed: settings.deepgramSpeed,
    },
    mac: { speed: settings.macSpeed || 'normal', rules: settings.macRules || '' },
    maxParallel: maxParallel(),
    setupDone: !!settings.setupDone,
    useChrome: !!settings.useChrome,
    needsSetup: !settings.setupDone || !agentReady,
  };
}
