import fs from 'node:fs';
import path from 'node:path';
import type { McpAnswer } from '../../lib/mcpServer.ts';
import type { Given } from './types.ts';

const LINKS = /^- \[Snapshot\]\(([^)\n]+)\)$/gm;
const INLINE = /```yaml\n([^]*?)\n```/;
const ADDRESS = /^- Page URL: (\S+)$/m;
const OWN_FOLDER = '.playwright-mcp';
const OWN_FILE = /^page-[\w.-]+\.yml$/;
const ACTING = 12_000;
const OPENING = 4000;
const OPENS_A_PAGE = ['browser_navigate', 'browser_navigate_back', 'browser_tabs'];

export interface SeenPage {
  answer: McpAnswer;
  page: string | null;
  address: string | null;
}
interface Saved {
  file: string;
  line: string;
  place: number;
}

function ownFile(folder: string, link: string) {
  const file = path.resolve(folder, link);
  if (!OWN_FILE.test(path.basename(file))) return null;
  try {
    const own = path.join(fs.realpathSync(folder), OWN_FOLDER, path.basename(file));
    return fs.realpathSync(file) === own ? own : null;
  } catch {
    return null;
  }
}

function savedPage(folder: string, { content }: McpAnswer): Saved | null {
  for (const [place, { text }] of content.entries())
    for (const [line, link] of (text ?? '').matchAll(LINKS)) {
      const file = ownFile(folder, link!);
      if (file) return { file, line, place };
    }
  return null;
}

const isShortEnough = (tool: string, page: string) =>
  page.length <= (OPENS_A_PAGE.includes(tool) ? OPENING : ACTING);

export function withPage(tool: string, folder: string, answer: McpAnswer, given: Given = {}): SeenPage {
  const texts = answer.content.map(({ text }) => text ?? '');
  const address = texts.map(text => ADDRESS.exec(text)?.[1]).find(Boolean) ?? null;
  const inline = texts.map(text => INLINE.exec(text)?.[1]).find(Boolean);
  if (inline) return { answer, address, page: inline };
  const saved = given.filename ? null : savedPage(folder, answer);
  if (!saved) return { answer, address, page: null };
  const page = fs.readFileSync(saved.file, 'utf8');
  if (!isShortEnough(tool, page)) return { answer, address, page };
  fs.rmSync(saved.file, { force: true });
  const content = answer.content.with(saved.place, {
    type: 'text',
    text: texts[saved.place]!.replace(saved.line, () => `\`\`\`yaml\n${page.trimEnd()}\n\`\`\``),
  });
  return { answer: { ...answer, content }, address, page };
}
