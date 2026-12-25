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

const inside = (xml: string, tag: string) =>
  new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'i').exec(xml)?.[1] || '';

function toItem(entry: string) {
  const text = plainText(inside(entry, 'title')) || 'Untitled';
  const key = inside(entry, 'guid') || inside(entry, 'id') || inside(entry, 'link') || text;
  return { key, text: text.slice(0, TEXT_LENGTH) };
}

export function readFeed(xml: string) {
  const entries = [...xml.matchAll(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi)].slice(0, MOST_ENTRIES);
  const items = entries.map(([entry]) => toItem(entry));
  return {
    items,
    text: items.map(({ text }) => text).join('\n'),
    title: plainText(inside(xml, 'title')).slice(0, TITLE_LENGTH),
  };
}
