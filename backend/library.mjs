import fs from 'node:fs';
import path from 'node:path';
import { db, save } from './store.mjs';
import * as Platform from './platform.mjs';
import * as Transcript from './transcript.mjs';
import * as Files from './files.mjs';
import * as Pages from './pages.mjs';
import { libraryOwner } from './brain.mjs';
import { groupsOf } from './libgroups.mjs';

const BROK = path.join(Platform.HOME, 'Brok');
const LIB = process.env.BROK_LIBRARY || path.join(BROK, 'library');
const MADE = path.join(BROK, 'generated');
const BOTS = path.join(Platform.DATA, 'bots');
const KINDS = {
  picture: 'png jpg jpeg webp gif heic svg avif',
  video: 'mp4 mov webm m4v',
  table: 'csv tsv xlsx xls numbers',
  doc: 'pdf doc docx pages rtf odt md txt html key ppt pptx',
};
const KIND = Object.fromEntries(Object.entries(KINDS).flatMap(([k, l]) => l.split(' ').map(e => [e, k])));
const SKIP = new Set(['node_modules', 'app-pictures', '__pycache__', 'venv', 'dist', 'build']);
const NOT = /^(claude|agents|memory|index|readme|license|requirements)\.(md|txt)$/i;
const TEXT = /\.(md|txt|csv|tsv|html)$/i;
const MAX = 4000;
const ext = f => path.extname(f).slice(1).toLowerCase();
const pins = () => (db.settings.libraryPins ??= []);
const titled = name => {
  const t = name
    .replace(/\.[a-z0-9]{1,8}$/i, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : name;
};

async function walk(dir, depth, seen, out = []) {
  let list;
  try {
    list = await fs.promises.readdir(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const d of list) {
    if (out.length >= MAX || d.name.startsWith('.') || SKIP.has(d.name)) continue;
    const abs = path.join(dir, d.name);
    if (d.isDirectory()) {
      if (depth > 0) await walk(abs, depth - 1, seen, out);
      continue;
    }
    if (d.isFile() && KIND[ext(d.name)] && !NOT.test(d.name) && !seen.has(abs)) out.push(abs);
  }
  return out;
}
function sent() {
  const names = new Map();
  const files = [];
  for (const [agentId, rows] of Object.entries(db.transcripts || {})) {
    if (!db.agents[agentId]) continue;
    for (const r of rows) {
      const m = r.body.message;
      if (m?.type === 'film-card' && m.film.file)
        names.set(path.basename(m.film.file), { bot: agentId, at: r.body.timestampMs });
      if (r.body.kind !== 'send-message' || m?.type !== 'attachment' || !m.name) continue;
      names.set(m.name, { bot: agentId, at: r.body.timestampMs });
      const id = /\/files\/sent-([0-9a-f]{16})\//.exec(m.url || '')?.[1];
      if (id)
        files.push({
          file: path.join(Files.UPLOADS, 'sent', id, m.name),
          bot: agentId,
          at: r.body.timestampMs,
        });
    }
  }
  return { names, files };
}

const folderOf = (file, bot) => {
  const root = [LIB, MADE, bot && path.join(BOTS, bot)].find(d => d && file.startsWith(d + path.sep));
  if (!root) return { dir: 'Sent in chats' };
  const parts = path.relative(root, file).split(path.sep).slice(0, -1);
  const aside = parts.some(p => p.startsWith('_'));
  const last = parts.filter(p => !p.startsWith('_')).at(-1);
  return {
    dir: last
      ? titled(last)
      : root === MADE
        ? 'Made for you'
        : root === LIB
          ? 'Library'
          : `${db.agents[bot]?.name || 'Bot'}'s folder`,
    ...(aside ? { aside: true } : {}),
  };
};
let cache = { at: 0, items: [] };
let making = null;
async function gather() {
  const seen = new Set();
  const items = [];
  const twin = new Set();
  const { names, files } = sent();
  const add = async (file, more = {}) => {
    const kind = KIND[ext(file)];
    if (!kind || seen.has(file)) return;
    let st;
    try {
      st = await fs.promises.stat(file);
    } catch {
      return;
    }
    const name = path.basename(file);
    const key = `${name}|${st.size}`;
    if (!st.isFile() || !st.size || twin.has(key)) return;
    seen.add(file);
    twin.add(key);
    items.push({
      id: file,
      file,
      kind,
      title: titled(name),
      name,
      bot: '',
      from: '',
      at: st.mtimeMs,
      v: Math.round(st.mtimeMs),
      size: st.size,
      len: 0,
      words: '',
      ...folderOf(file, more.bot),
      ...more,
    });
  };
  const keeper =
    libraryOwner(Object.values(db.agents).filter(a => a.kind !== 2 && a.id !== db.settings.mainAgentId))
      ?.id || '';
  let index = [];
  try {
    index = JSON.parse(await fs.promises.readFile(path.join(LIB, 'index.json'), 'utf8'));
  } catch {}
  for (const x of Array.isArray(index) ? index : index.items || []) {
    if (!x?.file) continue;
    const file = path.resolve(LIB, String(x.file));
    if (!file.startsWith(LIB + path.sep)) continue;
    const day = Date.parse(x.collected || '');
    await add(file, {
      ...(day ? { at: day } : {}),
      bot: keeper,
      from: String(x.handle || ''),
      g: groupsOf(x),
      len: Number(x.duration_s) || 0,
      words: [x.topics, x.people, x.scene, x.emotion, x.useWhen, x.notes, x.proof]
        .flat()
        .filter(Boolean)
        .join(' ')
        .toLowerCase(),
    });
  }
  for (const f of await walk(LIB, 4, seen)) {
    const by = names.get(path.basename(f));
    await add(f, { bot: by?.bot || keeper });
  }
  for (const f of await walk(MADE, 2, seen)) {
    const by = names.get(path.basename(f));
    await add(f, by ? { bot: by.bot } : {});
  }
  for (const a of Object.values(db.agents))
    if (a.kind !== 2) for (const f of await walk(path.join(BOTS, a.id), 3, seen)) await add(f, { bot: a.id });
  for (const s of files) await add(s.file, { bot: s.bot, at: s.at });
  for (const p of Pages.list())
    items.push({
      id: `page:${p.id}`,
      page: p.id,
      kind: 'page',
      title: p.title,
      name: p.title,
      bot: p.agentId,
      from: '',
      at: p.at,
      v: p.look || 0,
      size: 0,
      len: 0,
      words: '',
    });
  return items.sort((a, b) => b.at - a.at);
}
export function all(fresh) {
  if (!fresh && Date.now() - cache.at < 4000) return Promise.resolve(cache.items);
  return (making ??= gather()
    .then(items => {
      cache = { at: Date.now(), items };
      return items;
    })
    .finally(() => {
      making = null;
    }));
}
const texts = new Map();
async function textOf(x) {
  if (!x.file || !TEXT.test(x.file) || x.size > 1_000_000) return '';
  const key = `${x.file}|${x.v}`;
  if (texts.has(key)) return texts.get(key);
  const t = (await fs.promises.readFile(x.file, 'utf8').catch(() => ''))
    .replace(/<[^>]{1,300}>/g, ' ')
    .toLowerCase()
    .slice(0, 300_000);
  if (texts.size > 600) texts.clear();
  texts.set(key, t);
  return t;
}
const plain = s =>
  String(s || '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase();
export async function find(q) {
  const words = plain(q).split(/\s+/).filter(Boolean).slice(0, 8);
  const out = [];
  for (const x of await all()) {
    const hay = plain(`${x.title} ${x.name} ${x.from} ${db.agents[x.bot]?.name || ''} ${x.words}`);
    if (
      words.every(w => hay.includes(w)) ||
      (TEXT.test(x.file || '') &&
        (await textOf(x).then(t => {
          const both = hay + ' ' + plain(t);
          return words.every(w => both.includes(w));
        })))
    )
      out.push(x.id);
  }
  return out;
}
const wire = ({ words, ...x }) => x;
export const OPS = {
  library: async x => ({ items: (await all(!!x.fresh)).map(wire), pins: pins() }),
  'library-find': async x => ({ ids: await find(String(x.q || '').slice(0, 200)) }),
  'library-pin': x => {
    const id = String(x.id || '');
    if (!id) throw new Error('Nothing to pin.');
    db.settings.libraryPins = [...(x.on ? [id] : []), ...pins().filter(p => p !== id)].slice(0, 500);
    save();
    Transcript.emitStateChanged('', ['library']);
    return { pins: pins() };
  },
};
