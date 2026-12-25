import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { z } from 'zod';
import type { SentItem } from './types.ts';

export const dropSchema = z.object({
  botId: z.string().default(''),
  paths: z.array(z.string()).default([]),
  files: z.array(z.object({ name: z.string(), bytes: z.custom<Uint8Array>(ArrayBuffer.isView) })).default([]),
  html: z.string().default(''),
  link: z.string().default(''),
  text: z.string().default(''),
});
export type Dropped = Omit<z.output<typeof dropSchema>, 'botId'>;

const isWeb = (value: string) => /^https?:\/\/\S+$/i.test(value);
const plainText = (html: string) =>
  html
    .replace(/<(style|script|title)[\s\S]*?<\/\1>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();

function pictureIn(html: string) {
  const tag = /<img\b[^>]*>/i.exec(html)?.[0] || '';
  const read = (name: string) =>
    new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`, 'i').exec(tag)?.[1]?.replace(/&amp;/g, '&') || '';
  const url = read('src');
  return isWeb(url) ? { url, name: read('alt') } : null;
}

function writeFiles(files: Dropped['files']) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'brok-drop-'));
  return files.map(({ name, bytes }, index) => {
    const file = path.join(folder, `${index || ''}${path.basename(name || 'file')}`);
    fs.writeFileSync(file, bytes);
    return file;
  });
}

export function itemFromDrop({
  paths = [],
  files = [],
  html = '',
  link = '',
  text = '',
}: Partial<Dropped>): SentItem | null {
  const picture = pictureIn(html);
  const kept = [...paths.filter(Boolean), ...(files.length ? writeFiles(files) : [])];
  if (picture && plainText(html).length < 3)
    return { kind: 'picture', name: picture.name, pictureUrl: picture.url, shot: kept[0] || '' };
  if (kept.length) return { kind: 'files', paths: kept };
  const words = text.trim();
  const address = [link, words].find(isWeb);
  if (address) return { kind: 'link', url: address, name: plainText(html) };
  return words ? { kind: 'text', text } : null;
}
