import fs from 'node:fs';
import path from 'node:path';
import { Vision } from '../../computers/index.ts';
import { LIBRARY, addToList } from './library.ts';

export interface Saving {
  title?: string;
  text?: string;
  url?: string;
  app?: string;
  note?: string;
  tags?: string[];
  screenshot?: boolean;
}

const FOLDER = path.join(LIBRARY, 'saved');
const LONGEST_NAME = 60;
const LONGEST_SUMMARY = 200;

const nameFor = (title: unknown) =>
  String(title || 'saved')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, LONGEST_NAME) || 'saved';

const twoDigits = (number: number) => String(number).padStart(2, '0');
function today() {
  const date = new Date();
  return `${date.getFullYear()}-${twoDigits(date.getMonth() + 1)}-${twoDigits(date.getDate())}`;
}

const pageFile = (name: string) => path.join(FOLDER, `${name}.md`);
function freeName(title: string) {
  const wanted = `${today()}-${nameFor(title)}`;
  let name = wanted;
  for (let copy = 2; fs.existsSync(pageFile(name)); copy++) name = `${wanted}-${copy}`;
  return name;
}

async function keepScreenshot(name: string) {
  let kept = '';
  try {
    const picture = await Vision.captureScreen();
    kept = `saved/${name}${path.extname(picture) || '.jpg'}`;
    fs.copyFileSync(picture, path.join(LIBRARY, kept));
  } catch {}
  return kept;
}

const pageOf = ({ title, text, url, app, note, tags = [] }: Saving, screenshot: string) =>
  [
    `# ${title}`,
    '',
    url && `Source: ${url}`,
    app && `Saved from: ${app}`,
    `Saved: ${new Date().toLocaleString('en-GB')}`,
    tags.length && `Tags: ${tags.join(', ')}`,
    note && `\n${note}`,
    screenshot && `\n![screenshot](${path.basename(screenshot)})`,
    text && `\n---\n\n${text}`,
  ]
    .filter(Boolean)
    .join('\n');

export async function saveToLibrary(saving: Saving) {
  const { title, text = '', url = '', app = '', note = '', tags = [] } = saving;
  if (!title) throw new Error('Give it a short title.');
  fs.mkdirSync(FOLDER, { recursive: true });
  const name = freeName(title);
  const screenshot = saving.screenshot ? await keepScreenshot(name) : '';
  fs.writeFileSync(pageFile(name), pageOf(saving, screenshot) + '\n');
  addToList({
    file: `saved/${name}.md`,
    type: 'saved',
    title,
    source: url || app || '',
    collected: today(),
    topics: tags,
    summary: note || text.slice(0, LONGEST_SUMMARY),
    ...(screenshot ? { screenshot } : {}),
  });
  return `Saved to the library as ${pageFile(name)}${screenshot ? ' with a screenshot' : ''}.`;
}
