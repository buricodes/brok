import { spawn } from 'node:child_process';
import * as Config from './config.mjs';

export async function quick(prompt, ms = 45_000) {
  if (Config.mode() === 'api') return (await import('./apiagent.mjs')).complete(prompt);
  return new Promise(resolve => {
    const child = spawn(
      Config.claudeBin(),
      [
        '-p',
        prompt,
        '--model',
        process.env.BROK_REVIEW_MODEL || 'haiku',
        '--output-format',
        'text',
        '--tools',
        '',
        '--setting-sources',
        'project,local',
      ],
      { env: { ...process.env, CLAUDECODE: '', ...Config.agentEnv() }, stdio: ['ignore', 'pipe', 'ignore'] },
    );
    let out = '';
    child.stdout.on('data', d => (out += d));
    const timer = setTimeout(() => child.kill(), ms);
    child.on('error', () => {
      clearTimeout(timer);
      resolve('');
    });
    child.on('close', () => {
      clearTimeout(timer);
      resolve(out);
    });
  });
}
export async function quickJson(prompt, ms) {
  try {
    const out = await quick(prompt, ms);
    return JSON.parse(out.slice(out.indexOf('{'), out.lastIndexOf('}') + 1));
  } catch {
    return null;
  }
}
