import type { Stats } from 'node:fs';
import fs from 'node:fs';
import path from 'node:path';
import { db } from '../../lib/store.ts';
import { libraryOwner } from '../memory/index.ts';
import * as Pages from '../pages/index.ts';
import { indexedClips } from './clipIndex.ts';
import { botFolder, filesIn, kindOf, LIBRARY, MADE, shelfOf, titleOf } from './folders.ts';
import { sentInChats } from './sentFiles.ts';
import type { ShelfItem } from './types.ts';

const FRESH_MS = 4000;
const LIBRARY_DEPTH = 4;
const MADE_DEPTH = 2;
const BOT_FOLDER_DEPTH = 3;
const ROOM = 2;

async function statOf(file: string): Promise<Stats | null> {
  try {
    return await fs.promises.stat(file);
  } catch {
    return null;
  }
}

class Shelf {
  readonly items: ShelfItem[] = [];
  readonly files = new Set<string>();
  private readonly copies = new Set<string>();

  async add(file: string, known: Partial<ShelfItem> = {}) {
    const kind = kindOf(file);
    if (!kind || this.files.has(file)) return;
    const stat = await statOf(file);
    if (!stat?.isFile() || !stat.size) return;
    const name = path.basename(file);
    const copy = `${name}|${stat.size}`;
    if (this.copies.has(copy)) return;
    this.files.add(file);
    this.copies.add(copy);
    this.items.push({
      id: file,
      file,
      kind,
      title: titleOf(name),
      name,
      bot: '',
      from: '',
      at: stat.mtimeMs,
      v: Math.round(stat.mtimeMs),
      size: stat.size,
      len: 0,
      words: '',
      ...shelfOf(file, known.bot),
      ...known,
    });
  }

  addPages() {
    for (const page of Pages.list())
      this.items.push({
        id: `page:${page.id}`,
        page: page.id,
        kind: 'page',
        title: page.title,
        name: page.title,
        bot: page.agentId,
        from: '',
        at: page.at,
        v: page.look || 0,
        size: 0,
        len: 0,
        words: '',
      });
  }
}

function libraryKeeper() {
  const bots = Object.values(db.agents).filter(
    agent => agent.kind !== ROOM && agent.id !== db.settings.mainAgentId,
  );
  return libraryOwner(bots)?.id || '';
}

async function gather() {
  const shelf = new Shelf();
  const { senders, files } = sentInChats();
  const senderOf = (file: string) => senders.get(path.basename(file));
  const keeper = libraryKeeper();
  for (const { file, story } of await indexedClips(keeper)) await shelf.add(file, story);
  for (const file of await filesIn(LIBRARY, LIBRARY_DEPTH, shelf.files))
    await shelf.add(file, { bot: senderOf(file)?.bot || keeper });
  for (const file of await filesIn(MADE, MADE_DEPTH, shelf.files)) {
    const sender = senderOf(file);
    await shelf.add(file, sender ? { bot: sender.bot } : {});
  }
  for (const agent of Object.values(db.agents)) {
    if (agent.kind === ROOM) continue;
    for (const file of await filesIn(botFolder(agent.id), BOT_FOLDER_DEPTH, shelf.files))
      await shelf.add(file, { bot: agent.id });
  }
  for (const { file, bot, at } of files) await shelf.add(file, { bot, at });
  shelf.addPages();
  return shelf.items.sort((a, b) => b.at - a.at);
}

let cache: { at: number; items: ShelfItem[] } = { at: 0, items: [] };
let gathering: Promise<ShelfItem[]> | null = null;

async function refill() {
  const items = await gather();
  cache = { at: Date.now(), items };
  return items;
}

export function all(fresh?: boolean) {
  if (!fresh && Date.now() - cache.at < FRESH_MS) return Promise.resolve(cache.items);
  return (gathering ??= refill().finally(() => {
    gathering = null;
  }));
}
