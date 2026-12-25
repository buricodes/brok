import fs from 'node:fs';
import { db } from '../../lib/store.ts';
import { all } from './shelf.ts';
import type { ShelfItem } from './types.ts';

const TEXT_FILE = /\.(md|txt|csv|tsv|html)$/i;
const LARGEST_FILE = 1_000_000;
const MOST_TEXT = 300_000;
const MOST_TEXTS_KEPT = 600;
const MOST_WORDS = 8;

const texts = new Map<string, string>();

async function textOf(item: ShelfItem) {
  if (!item.file || !TEXT_FILE.test(item.file) || item.size > LARGEST_FILE) return '';
  const key = `${item.file}|${item.v}`;
  if (texts.has(key)) return texts.get(key)!;
  const text = (await fs.promises.readFile(item.file, 'utf8').catch(() => ''))
    .replace(/<[^>]{1,300}>/g, ' ')
    .toLowerCase()
    .slice(0, MOST_TEXT);
  if (texts.size > MOST_TEXTS_KEPT) texts.clear();
  texts.set(key, text);
  return text;
}

const withoutAccents = (text: unknown) =>
  String(text || '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase();

async function fits(item: ShelfItem, words: string[]) {
  const about = withoutAccents(
    `${item.title} ${item.name} ${item.from} ${db.agents[item.bot]?.name || ''} ${item.words}`,
  );
  if (words.every(word => about.includes(word))) return true;
  if (!TEXT_FILE.test(item.file || '')) return false;
  const everything = about + ' ' + withoutAccents(await textOf(item));
  return words.every(word => everything.includes(word));
}

export async function find(question: string) {
  const words = withoutAccents(question).split(/\s+/).filter(Boolean).slice(0, MOST_WORDS);
  const found: string[] = [];
  for (const item of await all()) if (await fits(item, words)) found.push(item.id);
  return found;
}
