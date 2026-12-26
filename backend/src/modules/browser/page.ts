import fs from 'node:fs';
import path from 'node:path';
import type { McpAnswer } from '../../lib/mcpServer.ts';

const LINK = /^- \[Snapshot\]\(([^)\n]+)\)$/m;
const INLINE = /```yaml\n([^]*?)\n```/;
const ACTING = 12_000;
const OPENING = 4000;
const OPENS_A_PAGE = ['browser_navigate', 'browser_navigate_back', 'browser_tabs'];

export interface SeenPage {
  answer: McpAnswer;
  page: string | null;
}

function fileOf(folder: string, link: string) {
  const file = path.resolve(folder, link);
  return file.startsWith(path.resolve(folder) + path.sep) ? file : null;
}

function read(file: string | null) {
  try {
    return file ? fs.readFileSync(file, 'utf8') : null;
  } catch {
    return null;
  }
}

const isShortEnough = (tool: string, page: string) =>
  page.length <= (OPENS_A_PAGE.includes(tool) ? OPENING : ACTING);

export function withPage(tool: string, folder: string, answer: McpAnswer): SeenPage {
  const inline = answer.content.map(({ text }) => INLINE.exec(text ?? '')?.[1]).find(Boolean);
  if (inline) return { answer, page: inline };
  const place = answer.content.findIndex(({ text }) => LINK.test(text ?? ''));
  const text = answer.content[place]?.text ?? '';
  const file = fileOf(folder, LINK.exec(text)?.[1] ?? '');
  const page = read(file);
  if (!file || page === null) return { answer, page: null };
  if (!isShortEnough(tool, page)) return { answer, page };
  fs.rmSync(file, { force: true });
  const content = answer.content.with(place, {
    type: 'text',
    text: text.replace(LINK, () => `\`\`\`yaml\n${page.trimEnd()}\n\`\`\``),
  });
  return { answer: { ...answer, content }, page };
}

export function lineOf(page: string, ref: string) {
  const line = page.split('\n').find(each => each.includes(`[ref=${ref}]`));
  return line?.trim().replace(/ \[.*$/, '') ?? null;
}
