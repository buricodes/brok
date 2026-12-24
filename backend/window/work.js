const lastStall = () => {
  for (let i = order.length - 1; i >= 0; i--) if (rows.get(order[i])?.b.stall) return order[i];
  return null;
};
const sinceText = ms => {
  const s = Math.max(0, Math.round((Date.now() - ms) / 1000));
  return s < 60
    ? `${s}s`
    : s < 3600
      ? `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`
      : `${Math.floor(s / 3600)}h ${String(Math.floor(s / 60) % 60).padStart(2, '0')}m`;
};
setInterval(
  () =>
    document.querySelectorAll('#rows [data-since]').forEach(el => {
      el.textContent = sinceText(Number(el.dataset.since));
    }),
  1000,
);

const SIC = {
  read: 'M4.5 2.5h4.5l3 3v8h-7.5z M9 2.5v3h3',
  run: 'M2.5 3.5h11v9h-11z M5 6.5l2 1.5-2 1.5 M8.5 10h2.5',
  edit: 'M10.5 2.8l2.7 2.7L6 12.7H3.3V10z',
  search: 'M7 3a4 4 0 1 1 0 8 4 4 0 0 1 0-8z M10 10l3.2 3.2',
  web: 'M8 2.2a5.8 5.8 0 1 1 0 11.6A5.8 5.8 0 0 1 8 2.2z M2.4 8h11.2 M8 2.2c1.9 2 1.9 9.6 0 11.6 M8 2.2c-1.9 2-1.9 9.6 0 11.6',
  down: 'M8 2.5v8 M4.8 7.6 8 10.8l3.2-3.2 M3 13.3h10',
  check: 'M3.6 8.4l2.8 2.8 6-6.4',
  x: 'M4.5 4.5l7 7 M11.5 4.5l-7 7',
  test: 'M6 2.5h4 M7 2.5v4L3.6 12.3a1.1 1.1 0 0 0 1 1.7h6.8a1.1 1.1 0 0 0 1-1.7L9 6.5v-4',
  build: 'M2.5 5.5 8 2.5l5.5 3v5L8 13.5l-5.5-3z M2.5 5.5 8 8.5l5.5-3 M8 8.5v5',
  talk: 'M3 4.5A1.5 1.5 0 0 1 4.5 3h7A1.5 1.5 0 0 1 13 4.5v5A1.5 1.5 0 0 1 11.5 11H7l-3 2.5V11h.5A1.5 1.5 0 0 1 3 9.5z',
  plan: 'M5.5 4h7 M5.5 8h7 M5.5 12h7 M3 4h.01 M3 8h.01 M3 12h.01',
  more: 'M4 8h.01 M8 8h.01 M12 8h.01',
  stop: 'M4.5 4.5h7v7h-7z',
  chev: 'M4.5 6.5 8 10l3.5-3.5',
  spark:
    'M8 2.5v2.2 M8 11.3v2.2 M2.5 8h2.2 M11.3 8h2.2 M4.2 4.2l1.5 1.5 M10.3 10.3l1.5 1.5 M11.8 4.2l-1.5 1.5 M5.7 10.3l-1.5 1.5',
};
const sic = (k, n = 12, w = 1.6) =>
  `<svg width="${n}" height="${n}" viewBox="0 0 16 16" aria-hidden="true"><path d="${SIC[k] || SIC.spark}" stroke="currentColor" stroke-width="${w}" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const TESTS =
  /\b(npm (run )?test|pnpm test|yarn test|jest|vitest|pytest|go test|cargo test|node --test|mocha|playwright test|rspec|phpunit)\b/;
const DOWNLOADS =
  /\b(curl|wget|ollama pull|git clone|docker pull|huggingface-cli download|hf download|yt-dlp)\b/;
const INSTALLS =
  /\b(npm (i|install|ci)|pnpm (i|install|add)|yarn (add|install)|brew install|pip3? install|uv (pip|add|sync)|cargo install|apt(-get)? install|gem install)\b/;
const BUILDS =
  /\b(npm run build|pnpm build|yarn build|make\b|tsc\b|cargo build|go build|xcodebuild|swift build|vite build|next build|node-gyp|package-mascot|electron-packager)\b/;
const base = f =>
  String(f || '')
    .split('/')
    .filter(Boolean)
    .pop() || '';
const hostOf = u => {
  try {
    return new URL(u).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
};
function stepKind(b) {
  if (b.name === 'useApp' || b.name === 'appTools') return 'app';
  const n = b.name || '';
  const cmd = b.detail?.cmd || (n === 'runCommand' ? b.summary : '') || '';
  if (n === 'runCommand')
    return TESTS.test(cmd)
      ? 'test'
      : DOWNLOADS.test(cmd)
        ? 'down'
        : INSTALLS.test(cmd)
          ? 'install'
          : BUILDS.test(cmd)
            ? 'build'
            : 'run';
  if (/^(editFile|writeFile|editNotebook)$/.test(n)) return 'edit';
  if (/^(readFile)$/.test(n)) return 'read';
  if (/^(findFiles|searchFiles)$/.test(n)) return 'search';
  if (/^(searchWeb)$/.test(n)) return 'websearch';
  if (/^(readWebPage)$/.test(n) || /^browser|^playwright|navigate|screenshot|click/i.test(n)) return 'web';
  if (/^(delegateTask|messageBot|askBot)$/.test(n)) return 'talk';
  if (/^(updatePlan|task|listTasks)$/.test(n)) return 'plan';
  return 'other';
}
const KIND = {
  test: ['test', 'testing', 'Running', 'Ran'],
  down: ['down', 'downloading', 'Downloading with', 'Downloaded with'],
  install: ['down', 'installing', 'Installing with', 'Installed with'],
  build: ['build', 'building', 'Building with', 'Built with'],
  run: ['run', 'running commands', 'Running', 'Ran'],
  edit: ['edit', 'coding', 'Editing', 'Edited'],
  read: ['read', 'reading', 'Reading', 'Read'],
  search: ['search', 'looking through files', 'Searching', 'Searched'],
  websearch: ['search', 'researching', 'Searching the web for', 'Searched the web for'],
  web: ['web', 'browsing', 'On', 'Visited'],
  talk: ['talk', 'checking with a Bot', 'Asking', 'Asked'],
  plan: ['plan', 'planning', 'Updating the plan', 'Updated the plan'],
  other: ['spark', 'working', '', ''],
  app: ['spark', 'working in your apps', 'In', 'In'],
};
const human = n =>
  String(n || '')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/^./, c => c.toUpperCase())
    .toLowerCase()
    .replace(/^./, c => c.toUpperCase());
function stepText(b, now) {
  const k = stepKind(b);
  const [, , ing, ed] = KIND[k];
  const verb = now ? ing : ed;
  const d = b.detail || {};
  const code = t => `<code>${esc(String(t).slice(0, 90))}</code>`;
  if (/^(test|down|install|build|run)$/.test(k))
    return `${verb} ${code(String(d.cmd || b.summary || '').split('\n')[0])}`;
  if (k === 'edit' || k === 'read') return `${verb} ${code(base(d.file || b.summary))}`;
  if (k === 'websearch') return `${verb} “${esc(String(d.query || b.summary).slice(0, 80))}”`;
  if (k === 'web')
    return `${verb} ${esc(hostOf(d.url || b.summary) || human(b.name))}${(d.url || b.summary) && !hostOf(d.url || b.summary) ? ` <span class="dim">${esc(String(b.summary).slice(0, 60))}</span>` : ''}`;
  if (k === 'search') return `${verb} for ${code(d.query || b.summary)}`;
  if (k === 'plan') return verb;
  if (k === 'app') return BrokApps.stepText(b, now);
  return `${esc(human(b.name))}${b.summary ? ` <span class="dim">${esc(String(b.summary).slice(0, 80))}</span>` : ''}`;
}
const durText = ms => {
  const s = Math.max(0, Math.round(ms / 1000));
  return s < 60
    ? `${s}s`
    : s < 3600
      ? `${Math.floor(s / 60)}m ${String(s % 60).padStart(2, '0')}s`
      : `${Math.floor(s / 3600)}h ${String(Math.floor(s / 60) % 60).padStart(2, '0')}m`;
};
function testCounts(t) {
  t = String(t || '');
  let p = 0;
  let f = 0;
  let m;
  if ((m = t.match(/Tests:\s+(?:(\d+) failed, )?(?:\d+ skipped, )?(\d+) passed/))) {
    f = +(m[1] || 0);
    p = +m[2];
  } else {
    if ((m = t.match(/# pass\s+(\d+)/))) p = +m[1];
    if ((m = t.match(/# fail\s+(\d+)/))) f = +m[1];
    if (!p && (m = t.match(/(\d+)\s+(passed|passing)\b/i))) p = +m[1];
    if (!f && (m = t.match(/(\d+)\s+(failed|failing)\b/i))) f = +m[1];
  }
  if (!p && !f) return null;
  const names = [...t.matchAll(/(?:✗|✕|×|✖|FAIL|not ok \d+ -)\s+(.{4,90})/g)]
    .map(x => x[1].trim())
    .filter((v, i, a) => a.indexOf(v) === i)
    .slice(0, 3);
  return { p, f, names };
}
function testHtml(c, fresh) {
  const total = c.p + c.f;
  const n = Math.min(total, 160);
  const fails = Math.max(c.f ? 1 : 0, Math.round((c.f / total) * n));
  const at = new Set(Array.from({ length: fails }, (_, i) => Math.floor(((i + 0.5) * n) / fails)));
  const cells = Array.from(
    { length: n },
    (_, i) => `<i class="${at.has(i) ? 'f' : 'p'}" style="--i:${i}"></i>`,
  ).join('');
  return `<div class="wtest"><div class="wline"><b${fresh ? ` class="count" style="--to:${total}"` : ''}>${fresh ? '' : total}</b><span>tests</span><span class="sep">·</span><span class="ok">${c.p} passed</span>${c.f ? `<span class="sep">·</span><span class="bad">${c.f} failed</span>` : ''}</div><div class="wstrip">${cells}</div>${c.names.length ? `<div class="wfails">${c.names.map(x => `<div>${sic('x', 10, 1.8)}${esc(x)}</div>`).join('')}</div>` : ''}</div>`;
}
function diffHtml(b) {
  const e = b.detail?.edit;
  if (!e) return '';
  const lines = (t, cls) =>
    String(t || '')
      .split('\n')
      .filter((l, i, a) => l.trim() || i < a.length - 1)
      .slice(0, cls === 'del' ? 3 : 5)
      .map(
        (l, i) =>
          `<div class="${cls}" style="--i:${i}"><i>${cls === 'del' ? '−' : '+'}</i>${esc(l.slice(0, 110)) || ' '}</div>`,
      )
      .join('');
  return `<div class="wcode"><div class="wtab">${sic('read', 11)}${esc(base(b.detail.file))}${e.more ? `<span class="dim">and ${e.more} more change${e.more > 1 ? 's' : ''}</span>` : ''}</div><pre>${lines(e.old, 'del')}${lines(e.new, 'add')}</pre></div>`;
}
let liveRead = null;
let livePoll = 0;
let liveFor = '';
const fmtRate = b =>
  b >= 1e6 ? `${(b / 1e6).toFixed(1)} MB/s` : b >= 1e3 ? `${Math.round(b / 1e3)} KB/s` : `${b} B/s`;
function readHtml() {
  const r = liveRead;
  if (!r?.running) return '<span class="dim">Checking…</span>';
  const quiet = Date.now() - (r.lastActAt || Date.now());
  const moving = r.cpu >= 5 || r.netBps > 200_000 || quiet < 60_000;
  const bits = [
    r.netBps > 200_000 ? `<span class="v">${fmtRate(r.netBps)}</span> down on this Mac` : '',
    r.cpu >= 1 ? `processor <span class="v">${r.cpu}%</span>` : 'processor idle',
    r.commands?.length ? `${r.commands.length} command${r.commands.length > 1 ? 's' : ''} running` : '',
  ].filter(Boolean);
  return `${bits.join('<span class="sep">·</span>')}<span class="health ${moving ? 'go' : 'quiet'}"><i></i>${moving ? 'moving' : `quiet for ${durText(quiet)}`}</span>`;
}
function pollLive() {
  clearTimeout(livePoll);
  const pendingNow =
    isLive(cur) &&
    view === 'chat' &&
    order.some(k => rows.get(k)?.b.kind === 'tool-call' && rows.get(k)?.b.status === 'pending');
  if (!pendingNow) {
    liveRead = null;
    liveFor = '';
    return;
  }
  const agentId = cur;
  api('live', { agentId })
    .then(r => {
      if (cur !== agentId) return;
      liveRead = r;
      liveFor = agentId;
      document.querySelectorAll('#rows .wread').forEach(el => (el.innerHTML = readHtml()));
    })
    .catch(() => {})
    .finally(() => {
      if (cur === agentId) livePoll = setTimeout(pollLive, 2000);
    });
}
const seenSteps = new Set();
function stepRow(r, list, i, live) {
  const b = r.b;
  const now = b.status === 'pending' && live;
  const failed = b.status === 'failed';
  const stale = b.status === 'pending' && !live;
  const k = stepKind(b);
  const next = list[i + 1]?.b.timestampMs;
  const took = b.doneMs ? b.doneMs - b.timestampMs : next ? next - b.timestampMs : 0;
  const isNew = live && !seenSteps.has(r.id);
  seenSteps.add(r.id);
  const cls = now ? 'now' : failed ? 'bad' : stale ? 'off' : 'ok';
  const icon = now || stale ? KIND[k][0] : failed ? 'x' : 'check';
  const d = now
    ? `<span class="d" data-since="${b.timestampMs || Date.now()}">${durText(Date.now() - (b.timestampMs || Date.now()))}</span>`
    : `<span class="d">${took ? durText(took) : ''}</span>`;
  return `<div class="ws ${cls}${isNew ? ' new' : ''}${shownTool.has(r.id) ? ' show' : ''}" data-tool="${esc(r.id)}"><span class="i">${sic(icon)}</span><span class="t n">${stepText(b, now)}</span>${d}</div>${shownTool.has(r.id) && b.result ? `<pre class="wres">${esc(b.result)}</pre>` : ''}`;
}
function toolHtml(list, live) {
  const id = list[0].id;
  const open = openTools.has(id);
  const a = byId(cur);
  const pend = list.find(r => r.b.status === 'pending');
  const lastB = (pend || list[list.length - 1]).b;
  const k = stepKind(lastB);
  const failed = list.filter(r => r.b.status === 'failed').length;
  const t0 = list[0].b.timestampMs || 0;
  const tEnd = Math.max(...list.map(r => r.b.doneMs || r.b.timestampMs || 0));
  if (!live) {
    const names = list
      .map(r => KIND[stepKind(r.b)][1])
      .filter((v, i, x) => x.indexOf(v) === i)
      .slice(0, 3)
      .join(', ');
    return `<div class="row work done${open ? ' open' : ''}" data-tools="${esc(id)}"><div class="wdone sum"><span class="ck${failed ? ' some' : ''}">${sic(failed ? 'x' : 'check', 11, 2)}</span><b>${list.length} step${list.length > 1 ? 's' : ''}</b><span class="dim">${tEnd > t0 ? durText(tEnd - t0) + ' · ' : ''}${esc(names)}${failed ? ` · ${failed} failed` : ''}</span><span class="chev">${sic('chev', 12)}</span></div>${open ? `<div class="wsteps">${list.map((r, i) => stepRow(r, list, i, false)).join('')}</div>` : ''}</div>`;
  }
  const SHOW = 3;
  const hidden = open ? 0 : Math.max(0, list.length - SHOW);
  const shown = list.slice(hidden);
  const lastEdit = [...list].reverse().find(r => r.b.detail?.edit && (r.b.status === 'pending' || !pend));
  const lastTest = [...list].reverse().find(r => stepKind(r.b) === 'test' && r.b.status !== 'pending');
  const counts = lastTest && testCounts(lastTest.b.result);
  const freshTest = counts && !seenSteps.has('t:' + lastTest.id);
  if (counts) seenSteps.add('t:' + lastTest.id);
  const extra =
    (pend
      ? `<div class="wlive"><div class="wread">${readHtml()}</div>${pend && lastEdit === pend ? diffHtml(pend.b) : ''}</div>`
      : '') +
    (!pend && lastEdit ? `<div class="wlive">${diffHtml(lastEdit.b)}</div>` : '') +
    (counts ? `<div class="wlive">${testHtml(counts, freshTest)}</div>` : '');
  const since = pend?.b.timestampMs;
  const head = `<div class="wh">${face(a, 's24')}<h3>${esc(a?.name || 'The Bot')} is <span class="wv">${esc(KIND[k][1])}</span></h3><span class="tm">${since ? `step <b data-since="${since}">${durText(Date.now() - since)}</b> · ` : ''}${t0 ? `<span data-since="${t0}">${durText(Date.now() - t0)}</span>` : ''}</span></div>`;
  const acts = pend
    ? `<div class="wnext"><button class="wbtn" data-act="stall-ask">${sic('talk', 11)}What's happening?</button><button class="wbtn" data-act="stop-step">${sic('stop', 10)}Stop step</button></div>`
    : '';
  return `<div class="row work live" data-tools="${esc(id)}">${head}<div class="wsteps">${hidden ? `<div class="ws more sum"><span class="i">${sic('more', 12, 2.2)}</span><span class="t">${hidden} earlier step${hidden > 1 ? 's' : ''}</span><span class="d"></span></div>` : ''}${shown.map((r, i) => stepRow(r, list, i + hidden, true)).join('')}</div>${extra}${acts}</div>`;
}
