import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFile } from 'node:child_process';
import * as Platform from './platform.mjs';
import * as Plugins from './plugins.mjs';
import { get, fetched, parse, titleOf, tidy } from './webread.mjs';

const DIR = path.join(Platform.DATA, 'links');
const KEEP_MS = 7 * 864e5;
const FAULT_MS = 3600_000;
const PR_MS = 45_000;
const GH = process.env.BROK_GH || 'gh';
const HUB = process.env.BROK_HUB || 'https://api.github.com';
const PR = /^https:\/\/github\.com\/([\w.-]{1,100})\/([\w.-]{1,100})\/pull\/(\d{1,9})(?:[/?#].*)?$/;
const ACTS =
  /(unsubscribe|confirm|verif|token|magic|reset|invit|log-?in|log-?out|sign-?(in|out|up)|auth|callback|delete|remove|approve|accept|activate|password|session|secret|key=|sig=|signature)/i;
const keyOf = u => crypto.createHash('sha1').update(u).digest('hex');
const now = () => Date.now();

const looksRandom = s => s.length >= 24 && /\d/.test(s) && /[a-z]/i.test(s) && !/[-_ ].*[-_ ].*[-_ ]/.test(s);
export function mayVisit(link) {
  let u;
  try {
    u = new URL(link);
  } catch {
    return false;
  }
  if (!/^https?:$/.test(u.protocol) || u.username || u.password || link.length > 400) return false;
  let rest;
  try {
    rest = decodeURIComponent(u.pathname + u.search);
  } catch {
    return false;
  }
  if (
    ACTS.test(rest) ||
    u.search.length > 120 ||
    /@/.test(u.search) ||
    u.hostname.split('.').some(looksRandom) ||
    u.hostname.length > 80
  )
    return false;
  return !rest.split(/[/?&=]/).some(looksRandom);
}

const PICTURES = [
  [/^\x89PNG/, 'image/png'],
  [/^\xff\xd8\xff/, 'image/jpeg'],
  [/^GIF8/, 'image/gif'],
  [/^RIFF....WEBP/s, 'image/webp'],
  [/^....ftypavi[fs]/s, 'image/avif'],
  [/^\x00\x00\x01\x00/, 'image/x-icon'],
];
const typeOf = buf => PICTURES.find(([re]) => re.test(buf.subarray(0, 16).toString('latin1')))?.[1] || '';
async function picture(link, base) {
  try {
    const r = await fetched(new URL(link, base).href);
    if (r.status !== 200 || !typeOf(r.body)) return '';
    const k = keyOf(r.url);
    fs.writeFileSync(path.join(DIR, k), r.body);
    return k;
  } catch {
    return '';
  }
}
export function serve(res, k) {
  const f = /^[0-9a-f]{40}$/.test(k || '') && path.join(DIR, k);
  let body;
  try {
    body = f && fs.readFileSync(f);
  } catch {}
  const type = body && typeOf(body);
  if (!type) {
    res.writeHead(404);
    return res.end();
  }
  res.writeHead(200, {
    'content-type': type,
    'x-content-type-options': 'nosniff',
    'cache-control': 'private, max-age=86400',
  });
  res.end(body);
}

function heads(doc) {
  const meta = {};
  const icons = [];
  const walk = n => {
    for (const c of n.children || []) {
      if (c.type !== 'tag') continue;
      if (c.name === 'meta') {
        const k = (c.attribs.property || c.attribs.name || '').toLowerCase();
        if (k && c.attribs.content && !(k in meta)) meta[k] = c.attribs.content;
      }
      if (
        c.name === 'link' &&
        /\bicon\b/i.test(c.attribs.rel || '') &&
        c.attribs.href &&
        !/\.svg(\?|$)/i.test(c.attribs.href)
      )
        icons.push(c.attribs.href);
      if (c.name !== 'body') walk(c);
    }
  };
  walk(doc);
  return { meta, icons };
}
const short = (t, n) => {
  const s = tidy(t || '').replaceAll('\n', ' ');
  return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s;
};

async function readPage(link) {
  const r = await get(link);
  if (r.status !== 200 || !/html/i.test(r.type)) return null;
  const doc = parse(r.text);
  const { meta, icons } = heads(doc);
  const title = short(meta['og:title'] || titleOf(doc), 140);
  if (
    !title ||
    /^(just a moment|attention required|access denied|sign in|log in|are you a robot)/i.test(title)
  )
    return null;
  const image = meta['og:image'] || meta['og:image:url'] || meta['twitter:image'];
  const [pic, icon] = await Promise.all([
    image ? picture(image, r.url) : '',
    picture(icons[0] || '/favicon.ico', r.url),
  ]);
  const text = short(meta['og:description'] || meta.description, 220);
  if (!pic && !text) return null;
  return {
    title,
    text: text === title ? '' : text,
    host: new URL(r.url).hostname.replace(/^www\./, ''),
    pic,
    icon,
  };
}

const clip = (t, n) => String(t ?? '').slice(0, n);
const VERDICT = {
  SUCCESS: 'ok',
  NEUTRAL: 'ok',
  SKIPPED: 'ok',
  FAILURE: 'bad',
  ERROR: 'bad',
  TIMED_OUT: 'bad',
  CANCELLED: 'bad',
  ACTION_REQUIRED: 'bad',
  STARTUP_FAILURE: 'bad',
};
function count(checks) {
  const c = { ok: 0, bad: 0, busy: 0, failed: '' };
  for (const x of checks) {
    const v = VERDICT[String(x.conclusion || x.state || '').toUpperCase()] || 'busy';
    c[v]++;
    if (v === 'bad' && !c.failed) c.failed = clip(x.name || x.context, 80);
  }
  return c;
}
function byGh(link) {
  return new Promise(done =>
    execFile(
      GH,
      [
        'pr',
        'view',
        link,
        '--json',
        'title,state,isDraft,additions,deletions,changedFiles,files,statusCheckRollup,number',
      ],
      {
        timeout: 12_000,
        maxBuffer: 8e6,
        env: { ...process.env, PATH: Plugins.toolPath(), GH_PROMPT_DISABLED: '1' },
      },
      (e, out) => {
        if (e) return done(null);
        try {
          const j = JSON.parse(out);
          done({
            title: j.title,
            state:
              j.state === 'MERGED'
                ? 'merged'
                : j.state === 'CLOSED'
                  ? 'closed'
                  : j.isDraft
                    ? 'draft'
                    : 'open',
            add: j.additions,
            del: j.deletions,
            count: j.changedFiles,
            files: (j.files || []).map(f => ({ path: f.path, add: f.additions, del: f.deletions })),
            checks: count(j.statusCheckRollup || []),
          });
        } catch {
          done(null);
        }
      },
    ),
  );
}
async function byWeb(owner, repo, n) {
  const ask = async p => {
    const r = await get(`${HUB}/repos/${owner}/${repo}/${p}`);
    if (r.status !== 200) throw new Error(String(r.status));
    return JSON.parse(r.text);
  };
  try {
    const j = await ask(`pulls/${n}`);
    const [files, runs] = await Promise.all([
      ask(`pulls/${n}/files?per_page=100`).catch(() => []),
      ask(`commits/${j.head.sha}/check-runs?per_page=100`).catch(() => ({})),
    ]);
    return {
      title: j.title,
      state: j.merged ? 'merged' : j.state === 'closed' ? 'closed' : j.draft ? 'draft' : 'open',
      add: j.additions,
      del: j.deletions,
      count: j.changed_files,
      files: files.map(f => ({ path: f.filename, add: f.additions, del: f.deletions })),
      checks: count(runs.check_runs || []),
    };
  } catch {
    return null;
  }
}
async function readPr(link, m) {
  const j = (await byGh(link.replace(/(\/pull\/\d+).*$/, '$1'))) || (await byWeb(m[1], m[2], m[3]));
  if (!j) return null;
  return {
    pr: true,
    repo: `${m[1]}/${m[2]}`,
    number: +m[3],
    ...j,
    title: clip(j.title, 200),
    files: j.files.slice(0, 100).map(f => ({ path: clip(f.path, 300), add: +f.add || 0, del: +f.del || 0 })),
  };
}

const held = new Map();
const busy = new Map();
const fileOf = k => path.join(DIR, k + '.json');
async function look(link) {
  const m = PR.exec(link);
  if (!m && !mayVisit(link)) return null;
  const k = keyOf(link);
  let was = held.get(k);
  if (!was && !m) {
    try {
      was = JSON.parse(fs.readFileSync(fileOf(k), 'utf8'));
    } catch {}
  }
  if (was && now() - was.at < (m ? PR_MS : was.v ? KEEP_MS : FAULT_MS)) return was.v;
  if (busy.has(k)) return busy.get(k);
  const job = (async () => {
    fs.mkdirSync(DIR, { recursive: true });
    const v = await (m ? readPr(link, m) : readPage(link)).catch(() => null);
    const kept = { at: now(), v: v || (m && was?.v) || null };
    held.set(k, kept);
    if (held.size > 300) held.delete(held.keys().next().value);
    if (!m) fs.writeFileSync(fileOf(k), JSON.stringify(kept));
    return kept.v;
  })().finally(() => busy.delete(k));
  busy.set(k, job);
  return job;
}
function sweep() {
  let list = [];
  try {
    list = fs.readdirSync(DIR);
  } catch {
    return;
  }
  for (const f of list)
    try {
      const p = path.join(DIR, f);
      if (now() - fs.statSync(p).mtimeMs > 30 * 864e5) fs.unlinkSync(p);
    } catch {}
}
setTimeout(sweep, 60_000).unref();
setInterval(sweep, 864e5).unref();

export const OPS = {
  links: async x => {
    const list = [...new Set((x.links || []).map(String))].slice(0, 6);
    return { seen: Object.fromEntries(await Promise.all(list.map(async l => [l, await look(l)]))) };
  },
};
