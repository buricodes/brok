const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const isWeb = value => /^https?:\/\/\S+$/i.test(value || '');
const plain = html =>
  html
    .replace(/<(style|script|title)[\s\S]*?<\/\1>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\s+/g, ' ')
    .trim();

function pictureIn(html) {
  const tag = /<img\b[^>]*>/i.exec(html)?.[0] || '';
  const read = name =>
    new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`, 'i').exec(tag)?.[1].replace(/&amp;/g, '&');
  return isWeb(read('src')) ? { url: read('src'), name: read('alt') || '' } : null;
}

function writeFiles(files) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'brok-drop-'));
  return files.map(({ name, bytes }, index) => {
    const file = path.join(folder, `${index || ''}${path.basename(name || 'file')}`);
    fs.writeFileSync(file, Buffer.from(bytes));
    return file;
  });
}

module.exports = function itemFromDrop({ paths = [], files = [], html = '', link = '', text = '' }) {
  const picture = pictureIn(html);
  const kept = [...paths.filter(Boolean), ...(files.length ? writeFiles(files) : [])];
  if (picture && plain(html).length < 3)
    return { kind: 'picture', name: picture.name, pictureUrl: picture.url, shot: kept[0] || '' };
  if (kept.length) return { kind: 'files', paths: kept };
  const address = isWeb(link) ? link : isWeb(text.trim()) ? text.trim() : '';
  if (address) return { kind: 'link', url: address, name: plain(html) };
  return text.trim() ? { kind: 'text', text } : null;
};
