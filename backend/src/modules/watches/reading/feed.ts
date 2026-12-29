import * as WebRead from '../../webRead/index.ts';

const MOST_ENTRIES = 300;
const TEXT_LENGTH = 200;
const TITLE_LENGTH = 120;
const START_LENGTH = 1200;

export const isFeed = (text: string) => /<(rss|feed|rdf:RDF)[\s>]/i.test(text.slice(0, START_LENGTH));

function plainText(markup: string) {
  const html = markup
    .replace(/<!\[CDATA\[|\]\]>/g, '')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&');
  return WebRead.tidy(WebRead.textOf(WebRead.parse(html))).replaceAll('\n', ' ');
}

function inside(xml: string, tag: string) {
  const start = new RegExp(`<${tag}(?:\\s[^<>]*)?>`, 'i').exec(xml);
  if (!start) return '';
  const rest = xml.slice(start.index + start[0].length);
  const end = rest.search(new RegExp(`</${tag}>`, 'i'));
  return end < 0 ? '' : rest.slice(0, end);
}

function entriesIn(xml: string) {
  const tag = /<(item|entry)[\s>]/i.exec(xml)?.[1];
  if (!tag) return [];
  const pieces = xml.split(new RegExp(`</${tag}>`, 'i'), MOST_ENTRIES + 1).slice(0, -1);
  return pieces.flatMap(piece => {
    const at = piece.search(new RegExp(`<${tag}[\\s>]`, 'i'));
    return at < 0 ? [] : [piece.slice(at)];
  });
}

function toItem(entry: string) {
  const text = plainText(inside(entry, 'title')) || 'Untitled';
  const key = inside(entry, 'guid') || inside(entry, 'id') || inside(entry, 'link') || text;
  return { key, text: text.slice(0, TEXT_LENGTH) };
}

export function readFeed(xml: string) {
  const items = entriesIn(xml).map(toItem);
  return {
    items,
    text: items.map(({ text }) => text).join('\n'),
    title: plainText(inside(xml, 'title')).slice(0, TITLE_LENGTH),
  };
}
