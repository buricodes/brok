// Settings: which agent runs the Bots, API keys, parallelism, voice.
// Stored in ~/Library/Application Support/Brok/config.json with mode 0600.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const FILE = process.env.BROK_CONFIG || path.join(os.homedir(), 'Library/Application Support/Brok/config.json');
let cfg = {};
try { cfg = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch {}
export const get = () => cfg;
export function set(patch) {
  cfg = { ...cfg, ...Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)) };
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(cfg, null, 2), { mode: 0o600 }); fs.chmodSync(FILE, 0o600);
  return cfg;
}

// ---- machine ----------------------------------------------------------------------------------------------
export function machine() {
  const cores = os.cpus().length, memGB = Math.round(os.totalmem() / 1024 ** 3);
  let chip = os.cpus()[0]?.model ?? '';
  try { chip = execFileSync('/usr/sbin/sysctl', ['-n', 'machdep.cpu.brand_string']).toString().trim() || chip; } catch {}
  const weak = memGB < 16 || cores < 8;
  const suggested = Math.max(1, Math.min(Math.floor(cores / 2), Math.floor(memGB / 4), 8));
  return { cores, memGB, chip, weak, suggestedParallel: weak ? Math.min(2, suggested) : suggested };
}
export const maxParallel = () => Number(cfg.maxParallel) || machine().suggestedParallel;

// ---- agent CLIs ---------------------------------------------------------------------------------------------
const which = (name, extra = []) => [...extra, `/opt/homebrew/bin/${name}`, `/usr/local/bin/${name}`, path.join(os.homedir(), '.local/bin', name)]
  .find(f => { try { return fs.statSync(f).isFile(); } catch { return false; } }) || null;
export function agents() {
  return {
    claude: which('claude'),
    codex: which('codex'), gemini: which('gemini'), // detected for info; Brok's engine drives Claude Code
  };
}
export const claudeBin = () => process.env.BROK_CLAUDE || agents().claude;
// Env for agent processes: subscription login by default, API key if the user gave one.
let envExtra = () => ({});
export const setEnvExtra = f => { envExtra = f; };
export const agentEnv = () => ({ ...(cfg.claudeConfigDir ? { CLAUDE_CONFIG_DIR: cfg.claudeConfigDir } : {}), ...envExtra() });
export const claudeHome = () => cfg.claudeConfigDir || path.join(os.homedir(), '.claude');

// 'claude' (Claude Code) or 'api' (any provider key + model). Explicit choice wins; else Claude Code if installed.
export const apiReady = () => !!cfg.apiModel && (!!cfg.apiKey || cfg.apiProvider === 'ollama');
export const mode = () => cfg.agentMode || (agents().claude ? 'claude' : 'api');
export function status() {
  const a = agents(), m = machine();
  const agentReady = mode() === 'claude' ? !!a.claude : apiReady();
  return {
    machine: m, agents: a, agentReady, mode: mode(), api: { provider: cfg.apiProvider || null, model: cfg.apiModel || null, hasKey: !!cfg.apiKey, baseUrl: cfg.apiBaseUrl || null },
    voice: { elevenlabs: !!cfg.elevenLabsKey, voiceId: cfg.elevenLabsVoiceId || null },
    maxParallel: maxParallel(), setupDone: !!cfg.setupDone, useChrome: !!cfg.useChrome,
    needsSetup: !cfg.setupDone || !agentReady,
  };
}
