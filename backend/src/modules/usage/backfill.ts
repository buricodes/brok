import fs from 'node:fs';
import path from 'node:path';
import * as Config from '../../config/config.ts';
import * as Platform from '../../lib/platform.ts';
import { priceUsd } from './prices.ts';
import { addOldRows, botIds, isBackfilled } from './repository.ts';
import { sourceOf } from './sources.ts';
import type { BackfilledRow, LoggedLine } from './types.ts';

function logsOf(agentId: string) {
  const workFolder = path.join(Platform.DATA, 'bots', agentId).replace(/[^a-zA-Z0-9]/g, '-');
  const folder = path.join(Config.claudeHome(), 'projects', workFolder);
  if (!fs.existsSync(folder)) return [];
  const names = fs.readdirSync(folder).filter(name => name.endsWith('.jsonl'));
  return names.map(name => path.join(folder, name));
}

function linesIn(file: string): LoggedLine[] {
  const lines = fs.readFileSync(file, 'utf8').split('\n');
  return lines.filter(Boolean).flatMap(line => {
    try {
      return [JSON.parse(line)];
    } catch {
      return [];
    }
  });
}

function messageIn({ type, message }: LoggedLine) {
  const content = message?.content;
  if (type !== 'user') return null;
  if (typeof content === 'string') return content;
  const isText = Array.isArray(content) && content.length && content.every(part => part.type === 'text');
  return isText ? content[0]!.text : null;
}

const startRow = (agentId: string, text: string, { timestamp }: LoggedLine): BackfilledRow => ({
  at: Date.parse(timestamp!) || 0,
  agentId,
  source: sourceOf(text, text.startsWith('[Brok routine')),
  costUsd: 0,
  input: 0,
  cacheRead: 0,
  cacheWrite: 0,
  output: 0,
  ms: 0,
  ok: true,
  backfilled: true,
});

function addAnswer(row: BackfilledRow, { message, timestamp }: LoggedLine) {
  const used = message!.usage!;
  row.costUsd += priceUsd(message!.model, used);
  row.input += used.input_tokens || 0;
  row.cacheRead += used.cache_read_input_tokens || 0;
  row.cacheWrite += used.cache_creation_input_tokens || 0;
  row.output += used.output_tokens || 0;
  row.ms = Math.max(row.ms, (Date.parse(timestamp!) || row.at) - row.at);
}

function rowsIn(file: string, agentId: string) {
  const rows: BackfilledRow[] = [];
  const counted = new Set<string | undefined>();
  for (const line of linesIn(file)) {
    const text = messageIn(line);
    if (text !== null && text !== undefined) rows.push(startRow(agentId, text, line));
    const row = rows.at(-1);
    const { type, message } = line;
    if (type !== 'assistant' || !row || !message?.usage || counted.has(message.id)) continue;
    counted.add(message.id);
    addAnswer(row, line);
  }
  return rows.filter(({ costUsd }) => costUsd > 0);
}

export function backfill() {
  if (isBackfilled()) return 0;
  const found = botIds().flatMap(id => logsOf(id).flatMap(file => rowsIn(file, id)));
  addOldRows(found);
  return found.length;
}
