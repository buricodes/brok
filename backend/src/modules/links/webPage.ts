import { fetched, get, parse, tidy, titleOf } from '../webRead/index.ts';
import type { PageNode } from '../webRead/index.ts';
import { pictureType } from './pictureType.ts';
import { writePicture } from './repository.ts';
import type { PagePreview } from './types.ts';

const TITLE_LENGTH = 140;
const TEXT_LENGTH = 220;
const IS_WALL = /^(just a moment|attention required|access denied|sign in|log in|are you a robot)/i;

interface PageHead {
  meta: Record<string, string>;
  icons: string[];
}

function noteMeta({ attribs }: PageNode, meta: PageHead['meta']) {
  const name = (attribs.property || attribs.name || '').toLowerCase();
  if (name && attribs.content && !(name in meta)) meta[name] = attribs.content;
}
const isIcon = ({ name, attribs }: PageNode) =>
  name === 'link' &&
  /\bicon\b/i.test(attribs.rel || '') &&
  !!attribs.href &&
  !/\.svg(\?|$)/i.test(attribs.href);

function readHead(document: PageNode): PageHead {
  const head: PageHead = { meta: {}, icons: [] };
  const walk = (children: PageNode[]) => {
    for (const child of children) {
      if (child.type !== 'tag') continue;
      if (child.name === 'meta') noteMeta(child, head.meta);
      if (isIcon(child)) head.icons.push(child.attribs.href!);
      if (child.name !== 'body') walk(child.children);
    }
  };
  walk(document.children);
  return head;
}

function shortened(text: string | undefined, length: number) {
  const line = tidy(text || '').replaceAll('\n', ' ');
  return line.length > length ? `${line.slice(0, length - 1).trimEnd()}…` : line;
}

async function keepPicture(link: string, pageLink: string) {
  try {
    const { status, body, url } = await fetched(new URL(link, pageLink).href);
    return status === 200 && pictureType(body) ? writePicture(url, body) : '';
  } catch {
    return '';
  }
}

export async function readPage(link: string): Promise<PagePreview | null> {
  const page = await get(link);
  if (page.status !== 200 || !/html/i.test(page.type)) return null;
  const document = parse(page.text);
  const { meta, icons } = readHead(document);
  const title = shortened(meta['og:title'] || titleOf(document), TITLE_LENGTH);
  if (!title || IS_WALL.test(title)) return null;
  const image = meta['og:image'] || meta['og:image:url'] || meta['twitter:image'];
  const [pic, icon] = await Promise.all([
    image ? keepPicture(image, page.url) : '',
    keepPicture(icons[0] || '/favicon.ico', page.url),
  ]);
  const text = shortened(meta['og:description'] || meta.description, TEXT_LENGTH);
  if (!pic && !text) return null;
  return {
    title,
    text: text === title ? '' : text,
    host: new URL(page.url).hostname.replace(/^www\./, ''),
    pic,
    icon,
  };
}
