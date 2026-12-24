const $ = id => document.getElementById(id);
const esc = t =>
  String(t ?? '').replace(
    /[&<>"']/g,
    c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
const api = async (op, body) => {
  const r = await fetch('/brok/app/' + op, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body || {}),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || j.error) throw new Error(j.error || 'Something went wrong');
  return j;
};
const get = p => fetch(p).then(r => r.json());
const post = (p, b) =>
  fetch(p, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(b || {}),
  }).then(async r => {
    const j = await r.json().catch(() => ({}));
    if (!r.ok || j.error) throw new Error(j.error || 'Something went wrong');
    return j;
  });
const { COLORS, ALIAS, SHAPES, colorOf, hashOf, svgFor } = BrokFaces;
const svg = d =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const ICON = {
  folder: svg('<path d="M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V17a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>'),
  file: svg('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>'),
  library: svg('<path d="M5 4v16M9 4v16M13 5l5 15"/>'),
  pages: svg('<rect x="3.5" y="4" width="17" height="16" rx="3"/><path d="M3.5 9h17M9 9v11"/>'),
  chev: svg('<path d="m6 9 6 6 6-6"/>'),
  stop: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="7" y="7" width="10" height="10" rx="2.5"/></svg>',
  area: svg(
    '<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3"/>',
  ),
  point: svg('<path d="M4 3l7 17 2.5-7L21 10.5z"/>'),
  reply: svg('<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>'),
  up2: svg('<path d="m18 15-6-6-6 6"/>'),
  down: svg('<path d="m6 9 6 6 6-6"/>'),
  speak: svg(
    '<path d="M11 5 6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/>',
  ),
  up: svg('<path d="M12 19V5M5 12l7-7 7 7"/>'),
  mic: svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
  screen: svg('<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>'),
  tasks: svg('<circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.5 2.5 4.5-5"/>'),
  clock: svg('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'),
  info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>'),
  fresh: svg('<path d="M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/>'),
  inbox: svg('<path d="M4 13h4l2 3h4l2-3h4"/><path d="M5 5h14l1 8v6H4v-6z"/>'),
  brain: svg(
    '<circle cx="6" cy="7" r="2.5"/><circle cx="18" cy="7" r="2.5"/><circle cx="12" cy="18" r="2.5"/><path d="M8 8.5l2.5 7.5M16 8.5l-2.5 7.5M8.5 7h7"/>',
  ),
  day: svg('<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>'),
  meet: svg('<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>'),
  shield: svg('<path d="M12 3 5 6v6c0 4 3 7 7 9 4-2 7-5 7-9V6z"/>'),
  wrench: svg(
    '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.5-.5-.5-2.5z"/>',
  ),
  people: svg(
    '<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0M16 4a3 3 0 0 1 0 6M21 20a6 6 0 0 0-4-5.6"/>',
  ),
  trash: svg('<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>'),
};

let S = { agents: [], main: null, live: [], handoffs: {}, needs: 0, unread: 0, name: '' };
let cur = null;
let view = 'chat';
let rows = new Map();
let order = [];
let more = false;
let unseen = new Set();
let openTools = new Set();
let shownTool = new Set();
let aboutSel = null;
let pending = [];
let picked = {};
let sideMode = null;
let model = null;
const byId = id => S.agents.find(a => a.id === id);
const isLive = id => S.live.includes(id);

const blob = a => svgFor(a, S.main);
let faceN = 0;
const faceKey = (a, dot) =>
  esc(
    [a?.id, a?.avatarUrl, a?.shape, a?.faceColor, a?.avatarColor, a?.color, dot].join('|') +
      (a?.members || []).map(id => faceKey(byId(id), '')).join(),
  );
function face(a, cls = '', dot = '') {
  const d = dot ? `<span class="dot ${dot}"></span>` : '';
  if (a?.avatarUrl) return `<div class="face ${cls}"><img src="${esc(a.avatarUrl)}" alt="">${d}</div>`;
  if (a?.room) {
    const m = (a.members || []).map(byId).filter(Boolean).slice(0, 2);
    return `<div class="face ${cls}" data-own="${faceKey(a, dot)}"><svg viewBox="0 0 40 40">${m.length ? m.map((b, i) => `<g transform="translate(${i ? 15 : 0} ${i ? 14 : 4}) scale(.62)">${blob(b, 'r' + faceN++ + i).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</g>`).join('') : `<circle cx="20" cy="20" r="15" fill="#2a2a2a"/>`}</svg>${d}</div>`;
  }
  return `<div class="face ${cls}" data-own="${faceKey(a, dot)}" data-fk="${esc(a?.id || '')}">${blob(a, faceN++)}${d}</div>`;
}

BrokFaces.animate({
  asleep: () => !document.hasFocus(),
  key: box =>
    box.dataset.fk +
    (box.closest('aside') ? ':s' : box.closest('.topbar') ? ':t' : ':m') +
    (box.dataset.at || ''),
  working: box =>
    !!(box.dataset.busy || box.querySelector('.dot.work') || (box.closest('.ident') && isLive(cur))),
});
const toast = t => {
  const el = $('toast');
  el.textContent = t;
  el.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => el.classList.remove('show'), 2800);
};
const GLIDE = 'cubic-bezier(.2,0,0,1)';
const EASE = 'cubic-bezier(.23,1,.32,1)';
function enter(el, rise = 6) {
  if (!el) return;
  el.enter?.cancel();
  el.enter = el.animate(
    [
      { opacity: 0, transform: Kit.calm() || !rise ? 'none' : `translateY(${rise}px)` },
      { opacity: 1, transform: 'none' },
    ],
    { duration: 220, easing: EASE },
  );
}
function enterFrame() {
  const p = $('page');
  const f = p.querySelector('iframe');
  if (!f) return;
  f.style.opacity = 0;
  const show = () => {
    if (f.style.opacity === '') return;
    f.style.opacity = '';
    enter(f);
  };
  f.addEventListener(
    'load',
    () => {
      show();
      try {
        f.contentWindow.addEventListener('keydown', e => {
          if (e.metaKey && e.key === 'k') {
            e.preventDefault();
            Finder.open();
          }
        });
      } catch {}
    },
    { once: true },
  );
  setTimeout(show, 1200);
}
const when = t => {
  const d = new Date(t);
  const now = new Date();
  const y = new Date(now - 864e5);
  const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === now.toDateString()) return 'Today ' + time;
  if (d.toDateString() === y.toDateString()) return 'Yesterday ' + time;
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }) + ' ' + time;
};
