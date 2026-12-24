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
export const chromePath = PLACES.find(file => file && fs.existsSync(file));

export async function startChrome(port) {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'brok-chrome-'));
  const options = ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${profile}`];
  if (process.env.CI) options.push('--no-sandbox');
  const chrome = spawn(chromePath, [...options, 'about:blank'], { stdio: 'ignore' });
  for (let tries = 0; tries < 60; tries++) {
    const answers = await fetch(`http://127.0.0.1:${port}/json/version`).catch(() => null);
    if (answers) break;
    await new Promise(resolve => setTimeout(resolve, 150));
  }
  return {
    pages: async () =>
      (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).filter(p => p.type === 'page'),
    close: async () => {
      const ended = new Promise(resolve => chrome.once('exit', resolve));
      chrome.kill();
      await ended;
      fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 });
    },
  };
}
