import fs from 'node:fs';
import path from 'node:path';
import { db, save } from '../../lib/store.ts';
import * as Platform from '../../lib/platform.ts';
import type { DayMemory, StoredRow } from './types.ts';

const FOLDER = path.join(Platform.DATA, 'day');
const ENDING = '.jsonl';
export const DATE = /^\d{4}-\d{2}-\d{2}$/;
const DATE_LENGTH = 'YYYY-MM-DD'.length;

fs.mkdirSync(FOLDER, { recursive: true });

export { save };

export function memory(): DayMemory {
  const saved = (db.day ||= {});
  saved.never ||= [];
  saved.cats ||= {};
  saved.mine ||= {};
  saved.summaries ||= {};
  saved.ideas ||= {};
  saved.quiet ||= {};
  saved.displays ||= {};
  saved.seen ||= {};
  saved.goal ||= 240;
  saved.nudgeAfter ||= 50;
  if (saved.paused === true) saved.paused = { until: null };
  return saved as DayMemory;
}

function fileOf(day: string) {
  if (!DATE.test(day)) throw new Error('That is not a day. Write it as YYYY-MM-DD.');
  return path.join(FOLDER, `${day}${ENDING}`);
}
const recordedFiles = () => fs.readdirSync(FOLDER).filter(name => name.endsWith(ENDING));

export const isRecorded = (day: string) => fs.existsSync(fileOf(day));
export const appendRows = (day: string, rows: StoredRow[]) =>
  fs.appendFileSync(fileOf(day), rows.map(row => JSON.stringify(row)).join('\n') + '\n');

function parseRow(line: string): StoredRow | null {
  try {
    return JSON.parse(line);
  } catch {
    return null;
  }
}

export function readRows(day: string): StoredRow[] {
  const file = fileOf(day);
  try {
    const lines = fs.readFileSync(file, 'utf8').split('\n').filter(Boolean);
    const rows = lines.map(parseRow).filter(Boolean) as StoredRow[];
    return rows.sort((one, other) => one.t - other.t);
  } catch {
    return [];
  }
}

export function deleteRows(day: string) {
  const file = fileOf(day);
  try {
    fs.unlinkSync(file);
  } catch {}
}

export function deleteRowsBefore(firstKeptDay: string) {
  for (const name of recordedFiles()) {
    const day = name.slice(0, DATE_LENGTH);
    if (day < firstKeptDay)
      try {
        fs.unlinkSync(path.join(FOLDER, name));
      } catch {}
  }
}

export const recordedDays = () =>
  recordedFiles()
    .map(name => name.slice(0, DATE_LENGTH))
    .sort();
export const firstDay = () => recordedDays()[0] ?? null;
