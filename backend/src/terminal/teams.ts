import path from 'node:path';
import { KEY_HEADER, readKey } from '../lib/keyFile.ts';
import { GatewayFailure } from './gateway.ts';
import type { Say } from './output.ts';
import type { Options } from './words.ts';

const BROK = process.env.BROK_SERVER || 'http://127.0.0.1:8799';
const IS_THIS_COMPUTER = new URL(BROK).hostname === '127.0.0.1';

interface Preview {
  name: string;
  bots: { name: string; skip?: string }[];
}

async function askBrok<Answer extends object>(address: string, body: object): Promise<Answer> {
  const response = await fetch(BROK + address, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      ...(IS_THIS_COMPUTER ? { [KEY_HEADER]: readKey() } : {}),
    },
    body: JSON.stringify(body),
  }).catch(() => {
    throw new GatewayFailure('notRunning');
  });
  const answer = (await response.json().catch(() => ({}))) as Answer & { error?: string };
  if (!response.ok || answer.error) throw new Error(answer.error || `HTTP ${response.status}`);
  return answer;
}

function previewText({ name, bots }: Preview) {
  const lines = bots.map(bot => `- ${bot.name}${bot.skip ? ` (skipped: ${bot.skip})` : ''}`);
  return [name, ...(lines.length ? lines : ['']), 'Run again with --yes to add it.'].join('\n');
}

export async function exportTeam(words: string[], options: Options, say: Say) {
  const saved = await askBrok<{ file: string }>('/brok/plugins/export', {
    name: words.join(' ') || undefined,
    bots: options.bots ? options.bots.split(',') : undefined,
  });
  say(saved, `Saved ${saved.file}`);
}

export async function importTeam([from]: string[], options: Options, say: Say) {
  if (!from) throw new Error('usage: brok team import <link|folder>');
  const source = /^https?:|^---/.test(from) ? from : path.resolve(from);
  if (!options.yes) {
    const preview = await askBrok<Preview>('/brok/plugins/import-preview', { source });
    return say(preview, previewText(preview));
  }
  const added = await askBrok<{ team: string; bots: string[] }>('/brok/plugins/import', { source });
  say(added, `Added ${added.team}: ${added.bots.join(', ') || 'no new Bots'}`);
}
