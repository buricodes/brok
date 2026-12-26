import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as Config from '../../config/config.ts';
import { haiku } from '../memory/index.ts';

const LONGEST_WAIT_MS = 60_000;
const QUICK_WAIT_MS = 30_000;

const hasOwnModel = () => Config.mode() === 'api' || !!Config.get().apiKey;

const runClaude = (claude: string, options: string[], folder: string) =>
  new Promise<string>((resolve, reject) => {
    const child = execFile(
      claude,
      options,
      {
        cwd: folder,
        timeout: LONGEST_WAIT_MS,
        env: { ...process.env, CLAUDECODE: '', ...Config.agentEnv() },
      },
      (problem, said, complaint) => (problem ? reject(new Error(`${said}\n${complaint}`)) : resolve(said)),
    );
    child.stdin?.end();
  });

async function lookOnPlan(data: string, system: string, question: string) {
  const claude = Config.claudeBin();
  if (!claude) throw new Error('not set up');
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'brok-photo-'));
  const photo = path.join(folder, 'photo.jpg');
  try {
    fs.writeFileSync(photo, Buffer.from(data, 'base64'), { mode: 0o600 });
    const prompt = `${system}\n\nThe photo is the file ${photo}. Read it first.\n\n${question}`;
    const options = [
      ...['-p', prompt, '--model', 'haiku', '--output-format', 'text'],
      ...['--tools', 'Read', '--allowedTools', `Read(/${photo})`],
      ...['--setting-sources', 'project,local', '--no-session-persistence'],
    ];
    return await runClaude(claude, options, folder);
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
}

export function lookAt(data: string, system: string, question: string) {
  if (!hasOwnModel()) return lookOnPlan(data, system, question);
  return haiku(system, question, { ms: QUICK_WAIT_MS, picture: { mediaType: 'image/jpeg', data } });
}
