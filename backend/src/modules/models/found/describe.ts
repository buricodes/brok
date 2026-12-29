import fs from 'node:fs';
import path from 'node:path';
import { headerOf } from './header.ts';
import type { OnDisk } from './types.ts';

const LEAST_BYTES = 50e6;
const BYTES_PER_GB = 1e9;
const LEAST_ROOM = 16_384;
const GGUF = /\.gguf$/i;
const OTHER_WEIGHTS = /\.(safetensors|weights)$/i;
const PART = /-(\d{5})-of-(\d{5})(?=\.\w+$)/;
const HUGGING_FACE = /models--(?:([^/\\]+?)--)?([^/\\]+)/;

interface Settings {
  library_name?: string;
  chat_template?: unknown;
  max_position_embeddings?: number;
  text_config?: { max_position_embeddings?: number };
}
interface Files {
  name: string;
  size: number;
}
type About = Pick<OnDisk, 'id' | 'weights' | 'library' | 'room'> & { template: string };

const textOf = (file: string) => (fs.existsSync(file) ? fs.readFileSync(file, 'utf8') : '');
const settingsIn = (file: string): Settings => JSON.parse(textOf(file) || '{}');
const sizeOf = (file: string) => fs.statSync(file, { throwIfNoEntry: false })?.size ?? 0;

export function nameOf(folder: string) {
  const [, owner, name] = HUGGING_FACE.exec(folder) ?? [];
  if (!name) return { name: path.basename(folder), repository: '' };
  return { name, repository: owner ? `${owner}/${name}` : name };
}

function complete(folder: string, names: string[], kind: RegExp): Files[] {
  const sets = Map.groupBy(
    names.filter(name => kind.test(name)),
    name => name.replace(PART, ''),
  );
  return [...sets.values()]
    .map(parts => parts.sort())
    .filter(parts => parts.length === Number(PART.exec(parts[0]!)?.[2] ?? 1))
    .map(parts => ({
      name: parts[0]!,
      size: parts.reduce((sum, part) => sum + sizeOf(path.join(folder, part)), 0),
    }))
    .filter(({ size }) => size >= LEAST_BYTES);
}

const describe = (folder: string, { name, size }: Files, { template, ...about }: About): OnDisk => ({
  ...about,
  repository: nameOf(folder).repository,
  folder,
  file: path.join(folder, name),
  gb: Number((size / BYTES_PER_GB).toFixed(1)),
  tools: /\btools\b/.test(template) && (!about.room || about.room >= LEAST_ROOM),
});

function aboutFile(folder: string, { name }: Files): About {
  const id = name.replace(PART, '').replace(GGUF, '').toLowerCase();
  return { id, weights: 'gguf', library: '', ...headerOf(path.join(folder, name)) };
}

function aboutFolder(folder: string, { name }: Files): About {
  const settings = settingsIn(path.join(folder, 'config.json'));
  const { chat_template: template = '' } = settingsIn(path.join(folder, 'tokenizer_config.json'));
  return {
    id: nameOf(folder).name.toLowerCase(),
    weights: name.endsWith('.safetensors') ? 'safetensors' : 'other',
    library: settings.library_name ?? '',
    room: settings.max_position_embeddings ?? settings.text_config?.max_position_embeddings ?? 0,
    template: textOf(path.join(folder, 'chat_template.jinja')) || JSON.stringify(template || ''),
  };
}

export function modelsIn(folder: string, names: string[]): OnDisk[] {
  const ggufs = complete(folder, names, GGUF).map(files => ({ files, about: aboutFile(folder, files) }));
  const [largest] = complete(folder, names, OTHER_WEIGHTS).sort((a, b) => b.size - a.size);
  const whole = largest ? [{ files: largest, about: aboutFolder(folder, largest) }] : [];
  return [...ggufs, ...whole]
    .filter(({ about }) => about.template.length > 2)
    .map(({ files, about }) => describe(folder, files, about));
}
