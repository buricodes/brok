import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const PLACES = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
];
const UNATTENDED = [
  '--headless=new',
  '--mute-audio',
  '--use-mock-keychain',
  '--password-store=basic',
  '--no-first-run',
  '--no-default-browser-check',
  '--disable-background-networking',
  '--disable-component-update',
  '--disable-sync',
];
const LONGEST_START = 30_000;
export const chromePath = PLACES.find(file => file && fs.existsSync(file));

const isTaken = port =>
  fetch(`http://127.0.0.1:${port}/json/version`).then(
    () => true,
    () => false,
  );

const endCleanly = () => process.exit(1);

async function waitUntilReady(chrome, port) {
  const giveUpAt = Date.now() + LONGEST_START;
  while (Date.now() < giveUpAt) {
    if (await isTaken(port)) return;
    if (chrome.exitCode !== null) throw new Error(`Chrome stopped while starting, code ${chrome.exitCode}.`);
    await new Promise(resolve => setTimeout(resolve, 150));
  }
  chrome.kill();
  throw new Error(`Chrome was not ready on port ${port} after ${LONGEST_START / 1000} seconds.`);
}

export async function startChrome(port) {
  if (await isTaken(port)) throw new Error(`Another Chrome still runs on port ${port}. Close it first.`);
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'brok-chrome-'));
  const options = [...UNATTENDED, `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`];
  if (process.env.CI) options.push('--no-sandbox');
  const chrome = spawn(chromePath, [...options, 'about:blank'], { stdio: 'ignore' });
  const closeWithTest = () => chrome.kill();
  process.once('exit', closeWithTest);
  process.once('SIGTERM', endCleanly);
  await waitUntilReady(chrome, port);
  return {
    pages: async () =>
      (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).filter(p => p.type === 'page'),
    close: async () => {
      const ended = new Promise(resolve => chrome.once('exit', resolve));
      process.off('exit', closeWithTest);
      process.off('SIGTERM', endCleanly);
      chrome.kill();
      await ended;
      await fs.promises.rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
    },
  };
}
