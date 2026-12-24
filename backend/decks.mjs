import fs from 'node:fs';
import path from 'node:path';
import pptx from 'pptxgenjs';
import './deckdraw.js';
import * as Platform from './platform.mjs';
import { mascotPost } from './mascotlink.mjs';
import { downloads, freeName, safeName } from './saves.mjs';

const D = globalThis.DeckDraw;
const MAX_SLIDES = 40;
const line = (s, n) =>
  String(s ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, n + 1);
export const LOOKS = Object.keys(D.LOOKS);
const tidy = (v, n, what, i) => {
  const s = line(v, n);
  if (s.length > n)
    throw new Error(
      `Slide ${i}: the ${what} is too long. Keep it under ${n} characters, say one thing per slide and put the rest in note.`,
    );
  return s;
};
export function slide(x, i) {
  if (!x || typeof x !== 'object') throw new Error(`Slide ${i} is not an object.`);
  const s = { title: tidy(x.title, 110, 'title', i) };
  if (!s.title && !x.quote) throw new Error(`Slide ${i} needs a title.`);
  if (x.text) {
    s.text = String(x.text).trim();
    if (s.text.length > 600) throw new Error(`Slide ${i} has too much text. Keep it under 600 characters.`);
  }
  if (x.quote) s.quote = tidy(x.quote, 260, 'quote', i);
  if (x.cover) s.cover = true;
  if (x.points?.length) {
    if (x.points.length > 7) throw new Error(`Slide ${i} has more than seven points. Split it.`);
    s.points = x.points.map(p => tidy(p, 150, 'point', i)).filter(Boolean);
  }
  if (x.table) {
    const t = x.table;
    if (
      !Array.isArray(t.head) ||
      !Array.isArray(t.rows) ||
      !t.head.length ||
      t.head.length > 6 ||
      t.rows.length > 9 ||
      !t.rows.length
    )
      throw new Error(`Slide ${i}: a table has head (up to 6 columns) and rows (1 to 9).`);
    s.table = {
      head: t.head.map(c => tidy(c, 40, 'table heading', i)),
      rows: t.rows.map(r => t.head.map((_, c) => tidy([].concat(r)[c], 70, 'table cell', i))),
      ...(Number.isInteger(t.mark) && t.rows[t.mark] ? { mark: t.mark } : {}),
    };
  }
  if (x.bars) {
    const b = x.bars;
    const v = (b.values || []).map(Number);
    if (!v.length || v.length > 9 || v.some(n => !Number.isFinite(n)) || b.labels?.length !== v.length)
      throw new Error(`Slide ${i}: bars needs labels and the same number of values (1 to 9 numbers).`);
    s.bars = {
      labels: b.labels.map(l => tidy(l, 40, 'label', i)),
      values: v,
      unit: line(b.unit, 8).slice(0, 8),
      ...(Number.isInteger(b.mark) && b.mark in v ? { mark: b.mark } : {}),
    };
  }
  if (x.picture)
    s.picture = String(x.picture)
      .replace(/^images\//, '')
      .toLowerCase();
  if (x.alt) s.alt = line(x.alt, 200).slice(0, 200);
  if (x.note) s.note = String(x.note).trim().slice(0, 3000);
  if (s.table && s.points) throw new Error(`Slide ${i} has a table and points. Use two slides.`);
  return s;
}
export function slides(x, images = []) {
  const l = typeof x === 'string' ? JSON.parse(x) : x;
  if (!Array.isArray(l) || !l.length) throw new Error('Pass slides, a list with at least one slide.');
  if (l.length > MAX_SLIDES) throw new Error(`A deck can have up to ${MAX_SLIDES} slides.`);
  const out = l.map((s, i) => slide(s, i + 1));
  for (const [i, s] of out.entries())
    if (s.picture && !images.includes(s.picture))
      throw new Error(`Slide ${i + 1} uses the picture ${s.picture}, which is not in images.`);
  return out;
}
export function change(old, edits) {
  let l = old.map(s => ({ ...s }));
  for (const e of [].concat(typeof edits === 'string' ? JSON.parse(edits) : edits)) {
    const n = Number(e.slide);
    const at = n - 1;
    if (!(Number.isInteger(n) && n >= (e.do === 'add' ? 0 : 1) && n <= l.length))
      throw new Error(`There is no slide ${e.slide}. Nothing was changed.`);
    if (e.do === 'remove') l.splice(at, 1);
    else if (e.do === 'add') l.splice(n, 0, e.content || {});
    else if (e.do === 'move') {
      const [s] = l.splice(at, 1);
      l.splice(Math.max(0, Math.min(l.length, Number(e.to) - 1 || 0)), 0, s);
    } else {
      const c = { ...l[at], ...(e.content || {}) };
      for (const k of Object.keys(c)) if (c[k] === null) delete c[k];
      l[at] = c;
    }
  }
  return l;
}
export const print = (list, look, src, grid) =>
  `<style>html,body{margin:0;padding:0;background:${grid ? '#222' : `#${D.LOOKS[look].bg}`}}${grid ? 'body{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;padding:8px}' : '@page{size:1280px 720px;margin:0}.dsl{width:1280px!important;height:720px;break-after:page;break-inside:avoid}.dsl:last-child{break-after:auto}'}${D.CSS}</style>${list.map((s, i) => D.draw(s, i, look, src)).join('')}`;

const IN = 13.333 / 960;
const MIME = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
};
async function office(p, list, look, dir) {
  const arial = f => (f === 'Helvetica Neue' ? 'Arial' : f);
  const was = D.LOOKS[look];
  const L = { ...was, font: arial(was.font), body: arial(was.body) };
  const doc = new pptx();
  doc.defineLayout({ name: 'W', width: 13.333, height: 7.5 });
  doc.layout = 'W';
  doc.title = p.title;
  doc.author = 'Brok';
  doc.company = '';
  const pt = px => Math.round(((px * 0.75 * 1280) / 960) * 10) / 10;
  const H = { fontFace: L.font, bold: L.weight >= 600, color: L.fg, margin: 0, fit: 'shrink' };
  const B = { fontFace: L.body, color: L.soft, margin: 0, fit: 'shrink' };
  const box = (x, y, w, h) => ({ x: x * IN, y: y * IN, w: w * IN, h: h * IN });
  list.forEach((s, i) => {
    const sl = doc.addSlide();
    const k = D.kind(s, i);
    const odd = i % 2;
    const pic = s.picture;
    const side = pic && k !== 'cover';
    sl.background = { color: L.bg };
    if (s.note) sl.addNotes(s.note);
    const put = (b, dark) => {
      const f = path.join(dir, pic);
      const n = Platform.imageSize(f) || {};
      sl.addImage({
        data: `${MIME[path.extname(pic)]};base64,${fs.readFileSync(f).toString('base64')}`,
        altText: s.alt || '',
        x: b.x,
        y: b.y,
        w: n.width || b.w,
        h: n.height || b.h,
        ...(n.width ? { sizing: { type: 'cover', x: 0, y: 0, w: b.w, h: b.h } } : {}),
      });
      if (dark) sl.addShape('rect', { ...b, fill: { color: '000000', transparency: 45 } });
    };
    let X = 56;
    let W = 848;
    if (side) {
      put(look === 'calm' ? box(odd ? 492 : 52, 52, 416, 436) : box(odd ? 490 : 0, 0, 470, 540));
      X = odd ? 56 : 520;
      W = odd ? 394 : 388;
    }
    if (k === 'cover') {
      const size = D.cover(s, look);
      const r = !pic
        ? [56, 120, 848, 300]
        : look === 'calm'
          ? [56, 90, 384, 360]
          : look === 'magazine'
            ? [56, 318, 848, 194]
            : [56, 120, 848, 372];
      if (pic)
        put(
          look === 'calm'
            ? box(480, 0, 480, 540)
            : look === 'magazine'
              ? box(0, 0, 960, 300)
              : box(0, 0, 960, 540),
          look === 'night',
        );
      return sl.addText(
        [
          {
            text: s.title,
            options: {
              fontSize: pt(size),
              fontFace: L.font,
              bold: L.weight >= 600,
              color: L.fg,
              breakLine: !!s.text,
            },
          },
          ...(s.text
            ? [
                {
                  text: s.text,
                  options: {
                    fontSize: pt(22),
                    fontFace: L.body,
                    color: pic && look === 'night' ? 'EEEEEE' : L.soft,
                    paraSpaceBefore: 14,
                  },
                },
              ]
            : []),
        ],
        { ...box(...r), margin: 0, valign: look === 'night' ? 'bottom' : 'middle', fit: 'shrink' },
      );
    }
    if (k === 'quote') {
      sl.addText(`“${s.quote}”`, {
        ...H,
        ...box(X, 90, W, 280),
        valign: 'bottom',
        fontSize: pt(s.quote.length > 160 ? 30 : s.quote.length > 90 ? 38 : 48),
      });
      return sl.addText([s.title, s.text].filter(Boolean).join(', '), {
        ...B,
        ...box(X, 390, W, 60),
        valign: 'top',
        fontSize: pt(20),
      });
    }
    const hs = D.head(s, !side);
    const hh = Math.min(170, Math.ceil((s.title.length * hs * 0.52) / W) * hs * 1.16 + 6);
    let y = k === 'text' && !side ? 84 : k === 'text' ? 120 : 52;
    sl.addText(s.title, { ...H, ...box(X, y, W, hh), valign: 'top', fontSize: pt(hs) });
    y += hh + 24;
    if (k === 'table') {
      const t = s.table;
      const fs2 = pt(D.cells(t));
      const right = t.head.map((_, c) => c > 0 && t.rows.every(r => !r[c] || D.isNum(r[c])));
      const cell = (text, c, o) => ({
        text,
        options: {
          align: right[c] ? 'right' : 'left',
          fontFace: L.body,
          fontSize: fs2,
          color: L.fg,
          border: [{ type: 'none' }, { type: 'none' }, { pt: 1, color: L.rule }, { type: 'none' }],
          margin: [5, 6, 5, 0],
          ...o,
        },
      });
      sl.addTable(
        [
          t.head.map((h, c) => cell(h, c, { fontSize: fs2 * 0.78, color: L.soft })),
          ...t.rows.map((r, n) =>
            r.map((v, c) => cell(v, c, n === t.mark ? { color: L.hi, bold: true } : {})),
          ),
        ],
        { ...box(X, y, W, 0), h: undefined, colW: t.head.map(() => (W * IN) / t.head.length) },
      );
      if (s.text) sl.addText(s.text, { ...B, ...box(X, 452, W, 48), valign: 'bottom', fontSize: pt(17) });
      return;
    }
    if (k === 'bars') {
      const b = s.bars;
      sl.addChart(doc.charts.BAR, [{ name: s.title, labels: b.labels, values: b.values }], {
        ...box(X, y, W, (s.text ? 440 : 496) - y),
        barDir: 'bar',
        chartColors: b.values.map((_, n) => (n === b.mark ? L.hi : L.soft)),
        catAxisOrientation: 'maxMin',
        valAxisHidden: true,
        valGridLine: { style: 'none' },
        catAxisLabelColor: L.soft,
        catAxisLabelFontFace: L.body,
        catAxisLabelFontSize: 14,
        catAxisLineShow: false,
        showValue: true,
        dataLabelColor: L.fg,
        dataLabelFontFace: L.body,
        dataLabelFontSize: 14,
        dataLabelFormatCode: /^[£$€¥]$/.test(b.unit)
          ? `"${b.unit}"#,##0.##`
          : b.unit
            ? `#,##0.##"${b.unit === '%' ? '%' : ' ' + b.unit.replace(/"/g, '')}"`
            : '#,##0.##',
        showLegend: false,
        showTitle: false,
        barGapWidthPct: 45,
      });
      if (s.text) sl.addText(s.text, { ...B, ...box(X, 452, W, 48), valign: 'bottom', fontSize: pt(17) });
      return;
    }
    const size = pt(D.words(s, !side));
    sl.addText(
      [
        ...(s.text
          ? s.text.split(/\n+/).map(t => ({ text: t, options: { breakLine: true, paraSpaceAfter: 8 } }))
          : []),
        ...(s.points || []).map(t => ({
          text: t,
          options: { bullet: { characterCode: '2013', indent: 16 }, breakLine: true, paraSpaceAfter: 8 },
        })),
      ],
      { ...B, ...box(X, y, side ? W : 760, 496 - y), valign: 'top', fontSize: size },
    );
  });
  return Buffer.from(await doc.write({ outputType: 'nodebuffer' }));
}
export async function save({ p, list, look, dir, as, url }) {
  const base = safeName(p.title);
  const into = downloads();
  if (!['pdf', 'pptx', 'png'].includes(as) || (as !== 'pdf' && !list))
    throw new Error('Unknown kind of file');
  if (as === 'pptx') {
    const f = freeName(into, base, 'pptx');
    fs.writeFileSync(f, await office(p, list, look, dir));
    return { path: f, name: path.basename(f), said: 'Saved to Downloads for PowerPoint' };
  }
  if (!Platform.MAC)
    throw new Error(
      list
        ? 'Here Brok can save a deck for PowerPoint. PDF and pictures need the Mac app.'
        : 'Saving a PDF needs the Mac app.',
    );
  const r = await mascotPost(
    '/page/save',
    { url, as, deck: !!list, count: list?.length || 0 },
    { timeoutMs: 90_000 },
  )
    .then(x => x.json())
    .catch(() => ({ error: 'away' }));
  if (r.error || !r.files?.length)
    throw new Error(
      r.error === 'away'
        ? 'Brok could not reach its app. Open Brok again and try once more.'
        : 'That did not work. Try again.',
    );
  if (as === 'pdf') {
    const f = freeName(into, base, 'pdf');
    fs.writeFileSync(f, Buffer.from(r.files[0], 'base64'));
    return { path: f, name: path.basename(f), said: 'Saved to Downloads as a PDF' };
  }
  let d = path.join(into, base);
  let n = 2;
  while (fs.existsSync(d)) d = path.join(into, `${base} ${n++}`);
  fs.mkdirSync(d);
  r.files.forEach((b, i) =>
    fs.writeFileSync(path.join(d, `Slide ${String(i + 1).padStart(2, '0')}.png`), Buffer.from(b, 'base64')),
  );
  return {
    path: d,
    name: path.basename(d),
    said: `${r.files.length} ${r.files.length === 1 ? 'picture' : 'pictures'} saved to Downloads`,
  };
}
