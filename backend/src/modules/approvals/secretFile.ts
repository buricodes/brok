import fs from 'node:fs';
import path from 'node:path';
import { WORK } from '../skills/index.ts';

const ONLY_THE_USER = 0o600;

const fileOf = (agentId: string) => path.join(WORK, agentId, '.secrets.env');

export function load(agentId: string): Record<string, string> {
  const file = fileOf(agentId);
  if (!fs.existsSync(file)) return {};
  const lines = fs.readFileSync(file, 'utf8').split('\n');
  return Object.fromEntries(
    lines.flatMap(line => {
      const [, name, value] = /^([A-Z_][A-Z0-9_]*)=(.*)$/.exec(line) || [];
      return name ? [[name, JSON.parse(value!)]] : [];
    }),
  );
}

export function store(agentId: string, name: string, value: string) {
  const file = fileOf(agentId);
  const secrets = Object.entries({ ...load(agentId), [name]: value });
  const lines = secrets.map(([key, secret]) => `${key}=${JSON.stringify(secret)}`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, lines.join('\n') + '\n', { mode: ONLY_THE_USER });
  fs.chmodSync(file, ONLY_THE_USER);
}
