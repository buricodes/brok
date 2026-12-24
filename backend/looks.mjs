import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import * as Platform from './platform.mjs';

const DIR = path.join(Platform.DATA, 'looks');
const WIDE = 640;
const KEEP = 3000;
const AT_ONCE = 3;
const IMAGE = /\.(png|jpe?g|webp|heic|gif|tiff?|bmp|avif)$/i;
const VIDEO = /\.(mp4|mov|webm|m4v)$/i;
const making = new Map();
const failed = new Map();
const queue = [];
let running = 0;
const run = (bin, args, ms = 15_000) => new Promise(ok => execFile(bin, args, { timeout: ms }, e => ok(!e)));

const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function sheet(file) {
  const fd = fs.openSync(file, 'r');
  const b = Buffer.alloc(12_000);
  const n = fs.readSync(fd, b, 0, b.length, 0);
  fs.closeSync(fd);
  let t = b.toString('utf8', 0, n).replace(/\r/g, '');
  if (t.includes('\0')) return '';
  if (/\.html$/i.test(file))
    t = t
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
  t = t.replace(/^---\n[\s\S]*?\n---\n/, '');
  const rows = t
    .split('\n')
    .map(l => l.trim())
    .filter(l => l && !/^([-*_=]{3,}|```.*)$/.test(l))
    .slice(0, 26)
    .map(l => {
      const h = /^#{1,6}\s+(.*)/.exec(l);
      const li = /^[-*•]\s+(.*)/.exec(l);
      const s = esc((h?.[1] || li?.[1] || l).replace(/\*\*|__|`/g, '').slice(0, 400));
      return h ? `<h1>${s}</h1>` : li ? `<p class="l">${s}</p>` : `<p>${s}</p>`;
    });
  return rows.length
    ? `<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:64px 76px;background:#fff;color:#2a2a2c;font:44px/64px -apple-system,sans-serif;overflow-wrap:anywhere}h1{margin:0 0 24px;font-size:62px;line-height:74px;color:#111}p{margin:0 0 20px}.l{padding-left:44px;text-indent:-44px}.l::before{content:"\\2022\\a0\\a0"}</style>${rows.join('')}`
    : '';
}
async function make(file, out) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'brok-look-'));
  const jpg = path.join(tmp, 'look.jpg');
  try {
    if (Platform.MAC) {
      let src = file;
      if (!IMAGE.test(file)) {
        let from = file;
        if (/\.(md|txt|html)$/i.test(file)) {
          const page = sheet(file);
          if (!page) return false;
          from = path.join(tmp, 'page.html');
          fs.writeFileSync(from, page);
        }
        await run('/usr/bin/qlmanage', ['-t', '-s', String(WIDE), '-o', tmp, from]);
        src = fs
          .readdirSync(tmp)
          .filter(n => n.endsWith('.png'))
          .map(n => path.join(tmp, n))[0];
        if (!src) return false;
      }
      await run('/usr/bin/sips', [
        '-s',
        'format',
        'jpeg',
        '-s',
        'formatOptions',
        '72',
        '-Z',
        String(WIDE),
        src,
        '--out',
        jpg,
      ]);
    } else if (VIDEO.test(file))
      await run('ffmpeg', [
        '-y',
        '-loglevel',
        'error',
        '-i',
        file,
        '-frames:v',
        '1',
        '-vf',
        `scale=${WIDE}:-2`,
        jpg,
      ]);
    else if (/\.pdf$/i.test(file))
      await run('pdftoppm', [
        '-jpeg',
        '-singlefile',
        '-scale-to',
        String(WIDE),
        file,
        path.join(tmp, 'look'),
      ]);
    else if (IMAGE.test(file))
      await run(Platform.has('magick') ? 'magick' : 'convert', [
        file + '[0]',
        '-auto-orient',
        '-resize',
        `${WIDE}x${WIDE}>`,
        '-quality',
        '72',
        jpg,
      ]);
    if (!fs.existsSync(jpg) || !fs.statSync(jpg).size) return false;
    fs.mkdirSync(DIR, { recursive: true, mode: 0o700 });
    fs.copyFileSync(jpg, out + '.tmp');
    fs.renameSync(out + '.tmp', out);
    return true;
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
function next() {
  while (running < AT_ONCE && queue.length) {
    running++;
    const job = queue.pop();
    job().finally(() => {
      running--;
      next();
    });
  }
}
function trim() {
  let all;
  try {
    all = fs.readdirSync(DIR);
  } catch {
    return;
  }
  if (all.length <= KEEP) return;
  all
    .map(n => {
      const f = path.join(DIR, n);
      return { f, at: fs.statSync(f).atimeMs };
    })
    .sort((a, b) => a.at - b.at)
    .slice(0, all.length - KEEP)
    .forEach(o => fs.rmSync(o.f, { force: true }));
}
setTimeout(trim, 90_000).unref();

export function of(file) {
  const st = fs.statSync(file);
  const out = path.join(
    DIR,
    crypto.createHash('sha1').update(`${file}|${st.mtimeMs}|${st.size}`).digest('hex') + '.jpg',
  );
  if (fs.existsSync(out)) return Promise.resolve(out);
  if (Date.now() - (failed.get(out) || 0) < 3600_000) return Promise.resolve(null);
  if (!making.has(out))
    making.set(
      out,
      new Promise(done => {
        queue.push(async () => {
          const ok = await make(file, out).catch(() => false);
          if (!ok) failed.set(out, Date.now());
          making.delete(out);
          done(ok ? out : null);
        });
        next();
      }),
    );
  return making.get(out);
}
