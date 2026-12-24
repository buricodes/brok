import { db, save, now, rid } from './store.mjs';
import * as Transcript from './transcript.mjs';
import * as Attention from './attention.mjs';
import * as Approvals from './approvals.mjs';
import * as Rules from './rules.mjs';
import * as Platform from './platform.mjs';
import * as GoogleAuth from './gauth.mjs';

const KINDS = {
  'application/vnd.google-apps.spreadsheet': 'sheet',
  'application/vnd.google-apps.document': 'doc',
  'application/vnd.google-apps.presentation': 'slides',
};
const WORD = { sheet: 'sheet', doc: 'document', slides: 'slides' };
const HOST = { sheet: 'sheets.googleapis.com', doc: 'docs.googleapis.com', slides: 'slides.googleapis.com' };
const LINK = { sheet: 'spreadsheets', doc: 'document', slides: 'presentation' };
const REACHES = /\b(IMPORT\w*|IMAGE|HYPERLINK|WEBSERVICE|GOOGLEFINANCE)\s*\(/i;
const MAX = 2000;
const asks = new Map();
const adding = { fault: '', added: 0, at: 0 };
let tell = () => {};
let seenAt = 0;
export const setTell = fn => {
  tell = fn;
};

const files = () => (db.gfiles ??= {});
const outs = () => (db.settings.googleOut ??= {});
const undos = () => (db.gundo ??= {});
const nameOf = id => db.agents[id]?.name || 'Brok';
const changed = () => Transcript.emitStateChanged('', ['gfiles']);
const real = list => [...new Set(list || [])].filter(b => db.agents[b] && db.agents[b].kind !== 2);
const isIn = f => !outs()[f.account] && GoogleAuth.has(f.account);
const need = id => {
  const f = files()[id];
  if (!f) throw new Error('That file is not on the list any more.');
  return f;
};
export const linkOf = f => `https://docs.google.com/${LINK[f.kind]}/d/${f.id}/edit`;

async function google(f, path, opts) {
  try {
    return await GoogleAuth.call(f.account, HOST[f.kind], path, opts);
  } catch (e) {
    if (e instanceof GoogleAuth.SignedOut) {
      outs()[f.account] = true;
      save();
      changed();
      throw new Error(
        'Google has signed the user out. Ask them to pick the file again in Settings, Google files.',
      );
    }
    if (e.gone) {
      f.gone = true;
      save();
      changed();
    }
    throw e;
  }
}
async function learn(id, account) {
  const j = await GoogleAuth.call(
    account,
    'www.googleapis.com',
    `/drive/v3/files/${encodeURIComponent(id)}?fields=id,name,mimeType,modifiedTime,trashed&supportsAllDrives=true`,
  );
  const kind = KINDS[j.mimeType];
  if (!kind || j.trashed) return null;
  return { id: j.id, kind, name: j.name, account, editedAt: Date.parse(j.modifiedTime) || 0 };
}
function put(info, extra) {
  const old = files()[info.id];
  files()[info.id] = {
    bots: [db.settings.mainAgentId].filter(Boolean),
    mode: 'ask',
    at: now(),
    ...old,
    ...info,
    ...extra,
  };
  delete files()[info.id].gone;
  return files()[info.id];
}
async function pick() {
  adding.fault = '';
  adding.added = 0;
  const done = GoogleAuth.pick();
  changed();
  done
    .then(async ({ email, ids }) => {
      delete outs()[email];
      for (const id of ids) {
        const info = await learn(id, email).catch(() => null);
        if (info) {
          put(info, { at: now() });
          adding.added++;
        }
      }
      adding.at = now();
      if (!adding.added)
        adding.fault = ids.length
          ? 'Those files could not be opened. Pick sheets, documents or slides.'
          : 'No file was picked.';
      save();
      changed();
    })
    .catch(e => {
      adding.fault = e.message;
      changed();
    });
}
async function refresh() {
  if (now() - seenAt < 5 * 60_000) return;
  seenAt = now();
  for (const f of Object.values(files()))
    if (isIn(f))
      try {
        const i = await learn(f.id, f.account);
        if (i) Object.assign(f, i, { gone: undefined });
        else f.gone = true;
      } catch (e) {
        if (e.gone) f.gone = true;
        if (e instanceof GoogleAuth.SignedOut) outs()[f.account] = true;
      }
  save();
  changed();
}
export function state() {
  if (Object.keys(files()).length) refresh().catch(() => {});
  return {
    ready: !!GoogleAuth.client(),
    wait: GoogleAuth.waiting(),
    fault: adding.fault,
    added: now() - adding.at < 60_000 ? adding.added : 0,
    accounts: [...new Set(Object.values(files()).map(f => f.account))].map(email => ({
      email,
      out: !!outs()[email] || !GoogleAuth.has(email),
    })),
    files: Object.values(files())
      .sort((a, b) => b.at - a.at)
      .map(f => ({
        id: f.id,
        kind: f.kind,
        name: f.name,
        account: f.account,
        bots: real(f.bots),
        mode: f.mode,
        made: f.made ? nameOf(f.made) : '',
        editedAt: f.editedAt || 0,
        changedAt: f.changedAt || 0,
        changedBy: f.changedBy ? nameOf(f.changedBy) : '',
        gone: !!f.gone || !isIn(f),
        link: linkOf(f),
      })),
  };
}

const mine = agentId => Object.values(files()).filter(f => f.bots.includes(agentId));
function pickFile(agentId, q) {
  const s = String(q || '').trim();
  const id = s.match(/\/d\/([\w-]{10,})/)?.[1] || s;
  const list = mine(agentId);
  const hits = list.filter(f => f.id === id);
  const named = hits.length ? hits : list.filter(f => f.name.toLowerCase() === s.toLowerCase());
  if (named.length > 1)
    throw new Error(
      `You may use ${named.length} files with that name. Use the id: ${named.map(f => `${f.id} (${WORD[f.kind]})`).join(', ')}.`,
    );
  if (!named.length)
    throw new Error(
      `You may not open ${s || 'that file'}. You have: ${list.map(f => f.name).join(', ') || 'no Google files yet'}. The user chooses files in Settings, Google files.`,
    );
  if (named[0].gone || !isIn(named[0]))
    throw new Error(
      'Brok cannot open that file any more. Ask the user to pick it again in Settings, Google files.',
    );
  return named[0];
}

const colName = n => {
  let s = '';
  for (n++; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
};
const colNum = s => [...s].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1;
const quoted = s => `'${s.replace(/'/g, "''")}'`;
function startOf(range, first) {
  const m =
    /^(?:(?:'((?:[^']|'')+)'|([^!]+))!)?\$?([A-Z]{1,3})\$?(\d{1,7})(?::\$?[A-Z]{1,3}\$?\d{1,7})?$/i.exec(
      String(range || '').trim(),
    );
  if (!m || Number(m[4]) < 1)
    throw new Error(`Give each range with its first cell, such as Sheet1!A5. “${range}” does not work.`);
  return {
    tab: m[1]?.replace(/''/g, "'") || m[2] || first,
    col: colNum(m[3].toUpperCase()),
    row: Number(m[4]),
  };
}
const box = (tab, c1, r1, c2, r2) => `${quoted(tab)}!${colName(c1)}${r1}:${colName(c2)}${r2}`;
async function values(f, ranges, how) {
  const j = await google(
    f,
    `/v4/spreadsheets/${f.id}/values:batchGet?valueRenderOption=${how}&${ranges.map(r => 'ranges=' + encodeURIComponent(r)).join('&')}`,
  );
  return (j.valueRanges || []).map(v => v.values || []);
}
const tabsOf = async f =>
  (
    await google(
      f,
      `/v4/spreadsheets/${f.id}?fields=sheets.properties(title,gridProperties(rowCount,columnCount))`,
    )
  ).sheets.map(s => ({
    name: s.properties.title,
    rows: s.properties.gridProperties?.rowCount || 0,
    cols: s.properties.gridProperties?.columnCount || 0,
  }));

const paras = (content, out = []) => {
  for (const c of content || []) {
    if (c.paragraph)
      out.push(
        c.paragraph.elements
          .map(e => e.textRun?.content || '')
          .join('')
          .replace(/\n$/, ''),
      );
    if (c.table) for (const r of c.table.tableRows) for (const x of r.tableCells) paras(x.content, out);
  }
  return out;
};
const allTabs = (tabs, out = []) => {
  for (const t of tabs || []) {
    if (t.documentTab) out.push(t.documentTab.body);
    allTabs(t.childTabs, out);
  }
  return out;
};
const shapes = (els, out = []) => {
  for (const e of els || []) {
    const t = x =>
      (x?.textElements || [])
        .map(y => y.textRun?.content || '')
        .join('')
        .split('\n')
        .forEach(l => l.trim() && out.push(l));
    t(e.shape?.text);
    for (const r of e.table?.tableRows || []) for (const c of r.tableCells || []) t(c.text);
    shapes(e.elementGroup?.children, out);
  }
  return out;
};
async function textOf(f) {
  if (f.kind === 'doc') {
    const d = await google(f, `/v1/documents/${f.id}?includeTabsContent=true`);
    const bodies = d.tabs ? allTabs(d.tabs) : [d.body];
    return { rev: d.revisionId, lines: bodies.flatMap(b => paras(b?.content)) };
  }
  const p = await google(f, `/v1/presentations/${f.id}`);
  return {
    rev: p.revisionId,
    lines: (p.slides || []).flatMap((s, i) => [`[Slide ${i + 1}]`, ...shapes(s.pageElements)]),
  };
}

export async function read(agentId, x) {
  const f = pickFile(agentId, x.file);
  if (f.kind !== 'sheet') {
    const t = (await textOf(f)).lines.join('\n');
    return t.length > 80_000 ? t.slice(0, 80_000) + '\n(cut short here)' : t || '(empty)';
  }
  const tabs = await tabsOf(f);
  const range = x.range ? String(x.range) : quoted(tabs[0].name);
  const [rows] = await values(f, [range], x.formulas ? 'FORMULA' : 'FORMATTED_VALUE');
  const from =
    x.range && /\d/.test(range.split('!').pop()) ? startOf(range, tabs[0].name) : { row: 1, col: 0 };
  const cut = rows.slice(0, 400);
  const text = cut.map((r, i) => `${from.row + i}\t${r.join('\t')}`).join('\n');
  return `Sheets in this file: ${tabs.map(t => `${t.name} (${t.rows} rows)`).join(', ')}\nShown: ${range}. The first number on each line is the row, the first column is ${colName(from.col)}.\n${text.slice(0, 80_000) || '(empty)'}${rows.length > 400 ? `\n(${rows.length - 400} more rows, ask for a range)` : ''}`;
}

const same = (a, b) => String(a ?? '') === String(b ?? '');
async function planSheet(f, x) {
  const list = [].concat(x.cells || []);
  if (!list.length) throw new Error('Give the cells to change.');
  const tabs = await tabsOf(f);
  const parts = [];
  let count = 0;
  for (const c of list.slice(0, 20)) {
    const at = startOf(c.range, tabs[0].name);
    const rows = c.values;
    const tab = tabs.find(t => t.name.toLowerCase() === at.tab.toLowerCase());
    if (!tab)
      throw new Error(
        `There is no sheet called ${at.tab}. This file has: ${tabs.map(t => t.name).join(', ')}.`,
      );
    if (!Array.isArray(rows) || !rows.length || rows.some(r => !Array.isArray(r)))
      throw new Error('values must be a list of rows, each a list of cells.');
    const w = Math.max(...rows.map(r => r.length));
    count += rows.length * w;
    if (!w || count > MAX) throw new Error(`Change between 1 and ${MAX} cells at a time.`);
    if (at.row + rows.length - 1 > tab.rows || at.col + w > tab.cols)
      throw new Error(
        `That runs past the end of ${tab.name}, which has ${tab.rows} rows and ${tab.cols} columns.`,
      );
    parts.push({
      tab: tab.name,
      row: at.row,
      col: at.col,
      w,
      values: rows.map(r =>
        Array.from({ length: w }, (_, i) =>
          r[i] === null || r[i] === undefined ? null : typeof r[i] === 'object' ? JSON.stringify(r[i]) : r[i],
        ),
      ),
    });
  }
  const spots = parts.map(p => box(p.tab, p.col, p.row, p.col + p.w - 1, p.row + p.values.length - 1));
  const was = await values(f, spots, 'FORMULA');
  parts.forEach((p, i) => {
    p.was = p.values.map((r, y) => r.map((_, z) => was[i][y]?.[z] ?? ''));
    p.values = p.values.map((r, y) => r.map((v, z) => (v === null ? p.was[y][z] : v)));
  });
  const left = parts.flatMap(p => p.values.flatMap((r, y) => r.filter((v, z) => !same(v, p.was[y][z]))));
  if (!left.length) throw new Error('Those cells already say that, so there is nothing to change.');
  const reach = parts.flatMap(p =>
    p.values.flatMap((r, y) =>
      r.flatMap((v, z) =>
        !same(v, p.was[y][z]) && REACHES.test(String(v))
          ? [{ at: `${p.tab}, ${colName(p.col + z)}${p.row + y}`, v: String(v).slice(0, 2000) }]
          : [],
      ),
    ),
  );
  if (reach.length > 10)
    throw new Error(
      'Change at most 10 formulas that load something from the internet at a time, so the user can look at each one.',
    );
  return { parts, count: left.length, risky: reach.length > 0, reach };
}
async function drawSheet(f, plan) {
  const show = plan.parts.slice(0, 3).map(p => {
    const c1 = Math.max(0, Math.min(p.col, p.col + p.w - 7));
    const c2 = Math.min(c1 + 6, Math.max(p.col + p.w - 1, c1 + 3));
    const from = Math.max(1, p.row - 3);
    const to = p.row + Math.min(p.values.length, 10) - 1;
    return { p, c1: p.w > 7 ? p.col : c1, c2: p.w > 7 ? p.col + 6 : c2, from, to };
  });
  const seen = await values(
    f,
    show.flatMap(s => [box(s.p.tab, s.c1, s.from, s.c2, s.to), box(s.p.tab, s.c1, 1, s.c2, 1)]),
    'FORMATTED_VALUE',
  );
  const grids = show.map((s, i) => {
    const rows = [];
    const head = seen[i * 2 + 1][0] || [];
    const cell = (v, extra) => ({ v: String(v ?? '').slice(0, 80), ...extra });
    if (s.from > 1 && head.some(Boolean))
      rows.push({
        n: 1,
        head: true,
        cells: Array.from({ length: s.c2 - s.c1 + 1 }, (_, z) => cell(head[z])),
      });
    for (let n = s.from; n <= s.to; n++)
      rows.push({
        n,
        head: n === 1,
        cells: Array.from({ length: s.c2 - s.c1 + 1 }, (_, z) => {
          const old = seen[i * 2][n - s.from]?.[z];
          const y = n - s.p.row;
          const q = s.c1 + z - s.p.col;
          const inside = y >= 0 && y < s.p.values.length && q >= 0 && q < s.p.w;
          return inside && !same(s.p.values[y][q], s.p.was[y][q])
            ? cell(s.p.values[y][q], { was: String(old ?? '').slice(0, 80), chg: true })
            : cell(old);
        }),
      });
    return {
      tab: s.p.tab,
      cols: Array.from({ length: s.c2 - s.c1 + 1 }, (_, z) => colName(s.c1 + z)),
      rows,
    };
  });
  const shown = grids.flatMap(g => g.rows.flatMap(r => r.cells.filter(c => c.chg))).length;
  return { grids, reach: plan.reach, count: plan.count, more: Math.max(0, plan.count - shown) };
}

const times = (text, s) => text.split(s).length - 1;
async function planText(f, x) {
  const list = []
    .concat(x.replace || [])
    .slice(0, 40)
    .map(r => ({ find: String(r.find ?? ''), with: String(r.with ?? '') }));
  const add = f.kind === 'doc' ? String(x.append || '').trim() : '';
  if (!list.length && !add) throw new Error(f.kind === 'doc' ? 'Give replace or append.' : 'Give replace.');
  const { rev, lines } = await textOf(f);
  const whole = lines.join('\n');
  const hits = new Map();
  for (const r of list) {
    if (!r.find || /\n/.test(r.find)) throw new Error('Each find must be a piece of one paragraph.');
    if (r.find === r.with) throw new Error('One of the changes changes nothing.');
    const n = times(whole, r.find);
    if (n !== 1)
      throw new Error(
        n
          ? `“${r.find.slice(0, 80)}” is there ${n} times. Give a longer piece so it is clear which one you mean.`
          : `“${r.find.slice(0, 80)}” is not in the ${WORD[f.kind]}. Read it again and copy the text exactly.`,
      );
    const n0 = lines.findIndex(l => l.includes(r.find));
    hits.set(n0, [...(hits.get(n0) || []), { ...r, at: lines[n0].indexOf(r.find) }]);
  }
  if (
    list.some((a, i) => list.some((b, j) => i !== j && (a.with.includes(b.find) || a.find.includes(b.find))))
  )
    throw new Error('Two of the changes touch the same words. Make them one change.');
  const spots = [...hits]
    .sort((a, b) => a[0] - b[0])
    .map(([n, found]) => {
      const line = lines[n];
      const segs = [];
      let at = 0;
      for (const h of found.sort((a, b) => a.at - b.at)) {
        if (h.at < at) throw new Error('Two of the changes touch the same words. Make them one change.');
        const t = line.slice(at, h.at);
        segs.push(
          {
            t:
              t.length <= 200
                ? t
                : at
                  ? `${t.slice(0, 90)} … ${t.slice(-90)}`
                  : '…' + t.slice(-138).replace(/^\S*\s/, ''),
          },
          { was: h.find.slice(0, 1200), now: h.with.slice(0, 1200) },
        );
        at = h.at + h.find.length;
      }
      const t = line.slice(at);
      segs.push({ t: t.length > 100 ? t.slice(0, 98).replace(/\s\S*$/, '') + '…' : t });
      return { segs };
    });
  if (add) spots.push({ segs: [{ was: '', now: add.slice(0, 1200) }], end: true });
  return { rev, list, add, spots, count: list.length + (add ? 1 : 0) };
}

async function applySheet(f, plan) {
  const spots = plan.parts.map(p => box(p.tab, p.col, p.row, p.col + p.w - 1, p.row + p.values.length - 1));
  const was = await values(f, spots, 'FORMULA');
  if (plan.parts.some((p, i) => p.was.some((r, y) => r.some((v, z) => !same(v, was[i][y]?.[z])))))
    throw Object.assign(new Error('Somebody changed those cells in the meantime.'), { moved: true });
  await google(f, `/v4/spreadsheets/${f.id}/values:batchUpdate`, {
    method: 'POST',
    body: { valueInputOption: 'USER_ENTERED', data: cellsOf(plan, 'values') },
  });
  const after = await values(f, spots, 'FORMULA');
  return {
    parts: plan.parts.map((p, i) => ({
      ...p,
      values: p.values.map((r, y) => r.map((_, z) => after[i][y]?.[z] ?? '')),
      sent: p.values,
    })),
  };
}
const cellsOf = (plan, key) =>
  plan.parts
    .flatMap(p => p.values.flatMap((r, y) => r.map((v, z) => ({ p, y, z, v: p[key][y][z] }))))
    .filter(c => !same((c.p.sent || c.p.values)[c.y][c.z], c.p.was[c.y][c.z]))
    .map(c => ({
      range: box(c.p.tab, c.p.col + c.z, c.p.row + c.y, c.p.col + c.z, c.p.row + c.y),
      values: [[c.v]],
    }));
async function backSheet(f, plan) {
  const now_ = await values(
    f,
    plan.parts.map(p => box(p.tab, p.col, p.row, p.col + p.w - 1, p.row + p.values.length - 1)),
    'FORMULA',
  );
  if (plan.parts.some((p, i) => p.values.some((r, y) => r.some((v, z) => !same(v, now_[i][y]?.[z])))))
    throw new Error('Those cells were changed again since, so Brok left them alone.');
  const all = cellsOf(plan, 'was');
  const sums = all.filter(c => String(c.values[0][0]).startsWith('='));
  const rest = all.filter(c => !sums.includes(c));
  for (const [data, how] of [
    [rest, 'RAW'],
    [sums, 'USER_ENTERED'],
  ])
    if (data.length)
      await google(f, `/v4/spreadsheets/${f.id}/values:batchUpdate`, {
        method: 'POST',
        body: { valueInputOption: how, data },
      });
}
const swap = (find, to) => ({
  replaceAllText: { containsText: { text: find, matchCase: true }, replaceText: to },
});
async function applyText(f, plan) {
  const requests = [
    ...plan.list.map(r => swap(r.find, r.with)),
    ...(plan.add ? [{ insertText: { text: '\n' + plan.add, endOfSegmentLocation: {} } }] : []),
  ];
  await google(
    f,
    f.kind === 'doc' ? `/v1/documents/${f.id}:batchUpdate` : `/v1/presentations/${f.id}:batchUpdate`,
    {
      method: 'POST',
      body: { requests, ...(plan.rev ? { writeControl: { requiredRevisionId: plan.rev } } : {}) },
    },
  ).catch(e => {
    throw /revision/i.test(e.message)
      ? Object.assign(new Error('Somebody changed it in the meantime.'), { moved: true })
      : e;
  });
  const back = [
    ...plan.list.map(r => ({ find: r.with, with: r.find })),
    ...(plan.add ? [{ find: plan.add, with: '' }] : []),
  ];
  if (back.some(r => !r.find || /\n/.test(r.find))) return null;
  const whole = (await textOf(f).catch(() => ({ lines: [] }))).lines.join('\n');
  return back.every(r => times(whole, r.find) === 1) ? { list: back } : null;
}
async function backText(f, u) {
  const { rev, lines } = await textOf(f);
  const whole = lines.join('\n');
  if (u.list.some(r => times(whole, r.find) !== 1))
    throw new Error('That text was changed again since, so Brok left it alone.');
  await google(
    f,
    f.kind === 'doc' ? `/v1/documents/${f.id}:batchUpdate` : `/v1/presentations/${f.id}:batchUpdate`,
    {
      method: 'POST',
      body: {
        requests: u.list.map(r => swap(r.find, r.with)),
        ...(rev ? { writeControl: { requiredRevisionId: rev } } : {}),
      },
    },
  );
}

const plan = (f, x) => (f.kind === 'sheet' ? planSheet(f, x) : planText(f, x));
const draw = async (f, p) => (f.kind === 'sheet' ? drawSheet(f, p) : { spots: p.spots, count: p.count });
const card = (w, patch) => {
  Object.assign(w.ask, patch);
  Transcript.update(w.agentId, w.row, { message: { type: 'gfile-change', ask: { ...w.ask } } });
};
function end(w, status, answer) {
  asks.delete(w.id);
  Attention.removePending(w.id);
  card(w, { status, ...(status === 'done' ? {} : { fault: '' }) });
  w.resolve(answer);
}
async function apply(w) {
  const { f } = w;
  card(w, { status: 'saving', fault: '' });
  try {
    const u = f.kind === 'sheet' ? await applySheet(f, w.plan) : await applyText(f, w.plan);
    Object.assign(f, { changedAt: now(), changedBy: w.agentId, editedAt: now() });
    if (u) {
      undos()[w.id] = { file: f.id, ...u };
      const keys = Object.keys(undos());
      for (const k of keys.slice(0, Math.max(0, keys.length - 40))) delete undos()[k];
    }
    if (f.kind === 'sheet')
      try {
        const p = u.parts;
        const s = await values(
          f,
          p.map(q => box(q.tab, q.col, q.row, q.col + q.w - 1, q.row + q.values.length - 1)),
          'FORMATTED_VALUE',
        );
        w.ask.grids = w.ask.grids.map((g, i) => ({
          ...g,
          rows: g.rows.map(r => ({
            ...r,
            cells: r.cells.map((c, z) =>
              c.chg
                ? { ...c, v: String(s[i][r.n - p[i].row]?.[colNum(g.cols[z]) - p[i].col] ?? '').slice(0, 80) }
                : c,
            ),
          })),
        }));
      } catch {}
    save();
    changed();
    card(w, { undo: !!u });
    end(
      w,
      'done',
      `The change is saved in ${f.name}. ${w.plan.count} ${f.kind === 'sheet' ? (w.plan.count === 1 ? 'cell' : 'cells') : w.plan.count === 1 ? 'place' : 'places'} changed. The user sees it in this chat, so do not list it again.`,
    );
  } catch (e) {
    if (e.moved)
      try {
        w.plan = await plan(f, w.x);
        card(w, await draw(f, w.plan));
      } catch (e2) {
        return end(w, 'gone', `It was not saved: ${e2.message}`);
      }
    if (!asks.has(w.id)) {
      asks.set(w.id, w);
      pend(w);
    }
    card(w, {
      status: 'ask',
      fault: e.moved ? `${e.message} Here is the change on top of the newest version.` : e.message,
    });
  }
}
const pend = w =>
  Attention.addPending({
    id: w.id,
    botId: w.agentId,
    botName: nameOf(w.agentId),
    kind: 'google',
    summary: w.ask.why || `It wants to change ${w.f.name}.`,
    said: `Hey, ${nameOf(w.agentId)} would like to change ${w.f.name}. You can look at it in its chat.`,
  });

export async function change(agentId, x) {
  const f = pickFile(agentId, x.file);
  if (f.mode === 'read') throw new Error(`The user lets you only read ${f.name}. Do not try another way.`);
  if (Approvals.readOnly())
    throw new Error(
      'Brok is in read-only mode. Ask the user to switch approvals to Auto-review or Run everything.',
    );
  const rule = await Rules.check(
    agentId,
    'mcp__google__change',
    { file: f.name, cells: x.cells, replace: x.replace, append: x.append },
    { app: { name: 'Google', does: `change ${f.name}`, reads: false }, safe: false },
  );
  if (rule?.level === 'never')
    throw new Error(
      `The user has a rule against this: ${Rules.sentence(rule.rule)}. Do not try another way.`,
    );
  const p = await plan(f, x);
  const picture = await draw(f, p);
  const free = f.mode === 'free' && !p.risky && rule?.level !== 'ask';
  const id = rid('gc_');
  for (const w of [...asks.values()])
    if (w.agentId === agentId && w.f === f) end(w, 'gone', 'Replaced by a newer change.');
  const ask = {
    status: free ? 'saving' : 'ask',
    file: f.id,
    name: f.name,
    kind: f.kind,
    link: linkOf(f),
    why: String(x.why || '')
      .trim()
      .slice(0, 240),
    risky: p.risky || false,
    fault: '',
    auto: free,
    ...picture,
  };
  const row = Transcript.append(agentId, {
    id,
    kind: 'send-message',
    message: { type: 'gfile-change', ask: { ...ask } },
  });
  return new Promise(resolve => {
    const w = { id, agentId, row, ask, f, x, plan: p, resolve };
    if (free) return void apply(w);
    asks.set(id, w);
    pend(w);
  });
}
export function cancel(agentId) {
  for (const w of [...asks.values()])
    if (w.agentId === agentId && w.ask.status !== 'saving') end(w, 'gone', 'No longer needed.');
}

async function reply(x) {
  const w = asks.get(String(x.id));
  if (x.act === 'undo') {
    const u = undos()[String(x.id)];
    const row = Transcript.find(String(x.agentId), String(x.id));
    const m = row?.body.message;
    if (!u || m?.type !== 'gfile-change')
      throw new Error(
        'Brok cannot take this one back any more. Google keeps older versions under File, Version history.',
      );
    const f = need(u.file);
    await (u.parts ? backSheet(f, u) : backText(f, u));
    delete undos()[String(x.id)];
    f.editedAt = now();
    save();
    changed();
    Transcript.update(String(x.agentId), row, {
      message: { ...m, ask: { ...m.ask, status: 'undone', undo: false } },
    });
    return void tell(
      String(x.agentId),
      `the user undid your last change to ${f.name}, so it is as it was before.`,
    );
  }
  if (!w || w.ask.status !== 'ask') throw new Error('This request is no longer open.');
  if (x.act === 'no')
    return end(
      w,
      'no',
      'The user does not want this change. Nothing was saved. Do not try again unless they ask.',
    );
  if (x.act === 'edit')
    return end(
      w,
      'no',
      'The user wants this change to be different and is writing what they want. Nothing was saved. End your turn now with one short line and wait for their message.',
    );
  if (x.act === 'always') {
    if (w.plan.risky)
      throw new Error('This change reaches out to the internet, so it is asked for every time.');
    w.f.mode = 'free';
    save();
    changed();
    card(w, { always: true });
  }
  if (x.act === 'go' || x.act === 'always') apply(w);
}

export async function make(agentId, x) {
  if (Approvals.readOnly()) throw new Error('Brok is in read-only mode.');
  const kind = x.kind === 'sheet' ? 'sheet' : 'doc';
  const name = String(x.name || '')
    .trim()
    .slice(0, 200);
  const account = Object.values(files())
    .filter(isIn)
    .sort((a, b) => b.at - a.at)[0]?.account;
  if (!name) throw new Error('Give it a name.');
  if (!account) throw new Error('Google is not connected yet. The user can do it in Settings, Google files.');
  const j =
    kind === 'sheet'
      ? await GoogleAuth.call(account, HOST.sheet, '/v4/spreadsheets', {
          method: 'POST',
          body: { properties: { title: name } },
        })
      : await GoogleAuth.call(account, HOST.doc, '/v1/documents', { method: 'POST', body: { title: name } });
  const f = put(
    { id: j.spreadsheetId || j.documentId, kind, name, account, editedAt: now() },
    { bots: real([agentId]), mode: 'free', made: agentId, at: now() },
  );
  save();
  changed();
  return `Made the ${WORD[kind]} “${name}” in the user's Google Drive. It is empty: fill it with change_google. id ${f.id}, link ${linkOf(f)}`;
}
const MODES = {
  ask: 'the user looks at each change first',
  free: 'you may change it',
  read: 'you may only read it',
};
export const list = agentId =>
  mine(agentId)
    .filter(f => !f.gone && isIn(f))
    .map(f => `- ${f.name} (${WORD[f.kind]}, id ${f.id}): ${MODES[f.mode]}`)
    .join('\n') ||
  'You have no Google files yet. The user picks them in Settings, Google files, and you see only those.';
export const promptNote = agentId => {
  const l = mine(agentId).filter(f => !f.gone && isIn(f));
  return l.length
    ? `Google files you may use: ${l
        .slice(0, 20)
        .map(f => f.name)
        .join(', ')}. Use read_google and change_google for them, not the browser.`
    : '';
};

const str = description => ({ type: 'string', description });
export const TOOLS = [
  {
    name: 'google_files',
    description: 'The Google Sheets, Docs and Slides the user lets you use.',
    inputSchema: { type: 'object', properties: {} },
    run: a => list(a),
  },
  {
    name: 'read_google',
    description:
      'Read a Google file you may use. A sheet comes with row numbers; a document or slides as text.',
    inputSchema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: str('Name, id or link'),
        range: str('Only for a sheet, such as Costs!A1:F40'),
        formulas: { type: 'boolean', description: 'Only for a sheet: show formulas instead of results' },
      },
    },
    run: read,
  },
  {
    name: 'change_google',
    description:
      'Change a Google file. Read it first. The user sees old and new side by side and says yes before it is saved, unless they let you change that file freely. Waits for their answer. Put everything that belongs together into one call.',
    inputSchema: {
      type: 'object',
      required: ['file', 'why'],
      properties: {
        file: str('Name, id or link'),
        why: str('One plain sentence for the user, such as "I would add November and correct the total."'),
        cells: {
          type: 'array',
          description: 'Only for a sheet',
          items: {
            type: 'object',
            required: ['range', 'values'],
            properties: {
              range: str('First cell, such as Costs!A9'),
              values: {
                type: 'array',
                description: 'Rows of cells. null leaves a cell as it is. Formulas start with =.',
                items: { type: 'array', items: {} },
              },
            },
          },
        },
        replace: {
          type: 'array',
          description: 'For a document or slides',
          items: {
            type: 'object',
            required: ['find', 'with'],
            properties: {
              find: str('Exact words from one paragraph that appear only once'),
              with: str('What they become'),
            },
          },
        },
        append: str('Only for a document: new text at the end'),
      },
    },
    run: change,
  },
  {
    name: 'make_google',
    description:
      "Make a new, empty Google Sheet or Doc in the user's Drive. You may change it freely afterwards.",
    inputSchema: {
      type: 'object',
      required: ['kind', 'name'],
      properties: { kind: { type: 'string', enum: ['sheet', 'doc'] }, name: str('File name') },
    },
    run: make,
  },
];
export const OPS = {
  gfiles: () => state(),
  'gfiles-client': x => {
    GoogleAuth.setClient(x);
    return state();
  },
  'gfiles-unclient': () => {
    GoogleAuth.cancel();
    GoogleAuth.dropClient();
    return state();
  },
  'gfiles-pick': async () => {
    await pick();
    return state();
  },
  'gfiles-reopen': () => {
    GoogleAuth.reopen();
    return state();
  },
  'gfiles-cancel': () => {
    GoogleAuth.cancel();
    adding.fault = '';
    changed();
    return state();
  },
  'gfiles-bots': x => {
    need(String(x.id)).bots = real(x.bots);
    save();
    changed();
    return state();
  },
  'gfiles-mode': x => {
    if (!MODES[x.mode]) throw new Error('Choose one of the three.');
    need(String(x.id)).mode = x.mode;
    save();
    changed();
    return state();
  },
  'gfiles-remove': x => {
    need(String(x.id));
    delete files()[String(x.id)];
    save();
    changed();
    return state();
  },
  'gfiles-open': x => {
    Platform.open(linkOf(need(String(x.id))));
    return { ok: true };
  },
  'gfiles-out': async x => {
    const email = String(x.email);
    await GoogleAuth.forget(email);
    for (const f of Object.values(files())) if (f.account === email) delete files()[f.id];
    delete outs()[email];
    save();
    changed();
    return state();
  },
  'gfile-reply': reply,
};
export async function landing(q) {
  const r = await GoogleAuth.back(q);
  return {
    ok: r.ok,
    title: r.ok
      ? r.count
        ? r.count === 1
          ? 'Your file is in Brok'
          : `${r.count} files are in Brok`
        : 'Google is connected'
      : 'Nothing was added',
    text: r.ok ? 'You can close this page and go back to Brok.' : r.text,
  };
}

for (const [agentId, rows] of Object.entries(db.transcripts || {}))
  for (const row of rows) {
    const m = row.body.message;
    if (m?.type === 'gfile-change' && ['ask', 'saving'].includes(m.ask?.status))
      Transcript.update(agentId, row, {
        message: { ...m, ask: { ...m.ask, status: m.ask.status === 'saving' ? 'unsure' : 'gone' } },
      });
  }
