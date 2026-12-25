import fs from 'node:fs';

const BYTES_READ = 12_000;
const MOST_LINES = 26;
const LONGEST_LINE = 400;
const STYLE =
  'body{margin:0;padding:64px 76px;background:#fff;color:#2a2a2c;font:44px/64px -apple-system,sans-serif;overflow-wrap:anywhere}h1{margin:0 0 24px;font-size:62px;line-height:74px;color:#111}p{margin:0 0 20px}.l{padding-left:44px;text-indent:-44px}.l::before{content:"\\2022\\a0\\a0"}';

const escapeHtml = (text: string) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function readStart(file: string) {
  const handle = fs.openSync(file, 'r');
  const bytes = Buffer.alloc(BYTES_READ);
  const length = fs.readSync(handle, bytes, 0, bytes.length, 0);
  fs.closeSync(handle);
  return bytes.toString('utf8', 0, length).replace(/\r/g, '');
}

const htmlToText = (html: string) =>
  html
    .replace(/<(script|style|head)\b[\s\S]*?(<\/\1>|$)/gi, '')
    .replace(/<h[1-3][^>]*>/gi, '\n# ')
    .replace(/<(br|\/p|\/h\d|\/li|\/div|\/tr)[^>]*>/gi, '\n')
    .replace(/<[^>]*>?/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&#39;|&rsquo;/g, "'")
    .replace(/&quot;/g, '"');

function drawLine(line: string) {
  const heading = /^#{1,6}\s+(.*)/.exec(line);
  const bullet = /^[-*•]\s+(.*)/.exec(line);
  const words = heading?.[1] || bullet?.[1] || line;
  const text = escapeHtml(words.replace(/\*\*|__|`/g, '').slice(0, LONGEST_LINE));
  if (heading) return `<h1>${text}</h1>`;
  return bullet ? `<p class="l">${text}</p>` : `<p>${text}</p>`;
}

export function sheetOf(file: string) {
  const content = readStart(file);
  if (content.includes('\0')) return '';
  const text = /\.html$/i.test(file) ? htmlToText(content) : content;
  const lines = text
    .replace(/^---\n[\s\S]*?\n---\n/, '')
    .split('\n')
    .map(line => line.trim())
    .filter(line => line && !/^([-*_=]{3,}|```.*)$/.test(line))
    .slice(0, MOST_LINES);
  if (!lines.length) return '';
  return `<!doctype html><meta charset="utf-8"><style>${STYLE}</style>${lines.map(drawLine).join('')}`;
}
