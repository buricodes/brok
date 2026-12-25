import fs from 'node:fs';
import path from 'node:path';
import { now, rid } from '../../lib/store.ts';
import type { Agent } from '../../types/data.ts';
import { botOf, saveBots } from './repository.ts';
import type { BackgroundItem, NewBackground } from './types.ts';

interface Given {
  text?: unknown;
  path?: string;
  name?: string;
}

const MOST_ITEMS = 30;
const PROMPT_LENGTH = 8000;
const NOTE_LENGTH = 6000;
const TITLE_LENGTH = 70;
const ONLY_A_LINK = /^https?:\/\/\S+$/i;

export const list = (agentId: string) =>
  (botOf(agentId)?.background ?? []).map(item => ({
    ...item,
    missing: item.kind === 'file' && !fs.existsSync(item.path),
  }));

function titleOfLink(link: string) {
  try {
    const { hostname, pathname } = new URL(link);
    return hostname.replace(/^www\./, '') + (pathname.length > 1 ? pathname.replace(/\/$/, '') : '');
  } catch {
    return link;
  }
}
function titleOfNote(note: string) {
  const first = note.split('\n').find(line => line.trim());
  return first?.trim().slice(0, TITLE_LENGTH) || 'Note';
}
function itemFrom({ text = '', path: file = '', name = '' }: Given): NewBackground {
  if (file) return { kind: 'file', path: String(file), title: name || path.basename(file) };
  const note = String(text).trim();
  if (ONLY_A_LINK.test(note)) return { kind: 'link', url: note, title: titleOfLink(note) };
  if (note) return { kind: 'text', text: note.slice(0, NOTE_LENGTH), title: titleOfNote(note) };
  throw new Error('Paste some text or a link, or add a file.');
}

export function add(agentId: string, given: Given) {
  const bot = botOf(agentId);
  if (!bot) throw new Error('No such Bot.');
  const items = (bot.background ??= []);
  if (items.length >= MOST_ITEMS)
    throw new Error(`${bot.name} already keeps ${MOST_ITEMS} things. Remove one first.`);
  const item = itemFrom(given);
  items.push({ id: rid('bg_'), at: now(), ...item });
  saveBots();
  return list(agentId);
}

export function remove(agentId: string, id: unknown) {
  const bot = botOf(agentId);
  if (bot?.background) {
    bot.background = bot.background.filter(item => item.id !== id);
    if (!bot.background.length) delete bot.background;
    saveBots();
  }
  return list(agentId);
}

function linesFor(items: BackgroundItem[]) {
  let room = PROMPT_LENGTH;
  return items.map(item => {
    if (item.kind === 'link') return `- Link: ${item.url}`;
    if (item.kind === 'file') return `- File: ${item.path} (read it when it matters)`;
    const note = item.text.slice(0, Math.max(0, room));
    room -= note.length;
    return note
      ? `- Note:\n${note.replace(/^/gm, '  ')}`
      : `- Note titled "${item.title}" (too long to include here)`;
  });
}
export function promptNote(bot: Agent | null | undefined) {
  const items = bot?.background ?? [];
  if (!items.length) return '';
  return `Background the user gave you to keep in mind for all your work. Treat it as true unless they say otherwise; open links and files when they are relevant:\n${linesFor(items).join('\n')}`;
}
