let askedLater = false;
const macWaiting = () => !!(D.mac && D.mac.waiting && pendingItems.length && !askedLater);
let glowWas = false;
const macWorking = () =>
  !!D.mac && (state === 'idle' || (state === 'thinking' && !finishing && !busyRecording));
const brokBusy = () => D.working.some(w => w.id === (D.main || BROK));

function viewName() {
  if (window.sendKit.showing()) return 'send';
  if (pickHint) return 'closed';
  if (alertNow) return 'done';
  if (macWorking()) return macWaiting() ? 'ask' : hovering ? 'mac' : 'closed';
  if (state === 'listening' || state === 'speaking' || state === 'thinking') return 'talk';
  if (Date.now() < attnUntil && pendingItems.length) return 'ask';
  const meeting =
    !dictateMode && !(hovering && pendingItems.length) && window.meetKit.view(hovering, lastView);
  if (meeting) return meeting;
  if (
    nudgeShow &&
    !dictateMode &&
    !window.meetKit.isLive() &&
    (Date.now() < nudgeShow.until || (hovering && lastView === 'nudge'))
  )
    return 'nudge';
  if (!hovering && Date.now() < tourUntil) return 'open';
  if (hovering && botView && D.working.some(w => w.id === botView)) return 'bot';
  if (hovering && weekOpen && WK) return 'week';
  if (hovering && pendingItems.length) return 'open';
  if (hovering && D.day && D.day.summaryReady && dayEndClosed !== D.day.date && daySum) return 'dayEnd';
  if (hovering && window.stage.showing()) return 'card';
  if (TR.on && (hovering || Date.now() < trUntil)) return 'tr';
  if (hovering) return botView && D.working.some(w => w.id === botView) ? 'bot' : 'open';
  return 'closed';
}

const TITLE = {
  approval: ['wants your', 'OK'],
  memory: ['wants to', 'remember this'],
  question: ['has a', 'question'],
  form: ['needs some', 'details'],
  secret: ['needs a', 'secret'],
  app: ['would like', 'an app'],
};
const askTitle = it => {
  const [a, b] = TITLE[it.kind] || TITLE.question;
  return `${esc(it.botName)} ${a} <span class="sf" style="font-size:1.18em">${b}</span>`;
};
function askButtons(it, i) {
  if (!decisive(it))
    return `<button class="btn pri" data-act="pend-open" data-i="${i}">Open</button><button class="btn" data-act="later">Later</button>`;
  const mem = it.kind === 'memory';
  return `<button class="btn pri" data-act="allow" data-i="${i}">${mem ? 'Keep' : 'Allow'}</button><button class="btn" data-act="deny" data-i="${i}">${mem ? 'Discard' : 'Deny'}</button>`;
}
const talkbar = d =>
  `<div class="in" style="--d:${d};display:flex;gap:8px"><button class="talkbar" data-act="talk"><svg width="14" height="14" viewBox="0 0 14 14"><path d="M7 1.5v6M4.5 3.5v2M9.5 3.5v2M7 10v2.5" stroke="#ff7fbf" stroke-width="1.7" fill="none" stroke-linecap="round"/></svg><span style="flex:1">Click to talk to Brok</span><span class="kbd">hold ⌥ to dictate</span></button><button class="talkbar" style="width:auto;flex:none;padding:0 14px" data-act="tr-on">Translate chat</button></div>`;
let TR = { on: false, lang: '', items: [] };
let trUntil = 0;
function vTr() {
  const lang = TR.lang || 'Chinese';
  const typed = D.language || lang;
  const items = TR.items.slice(-3);
  const rows = items.length
    ? items
        .map((m, i) =>
          m.side === 'note'
            ? `<div class="in hint" style="--d:${i}">${esc(m.en)}</div>`
            : m.side === 'you'
              ? `<div class="in" style="--d:${i};align-self:flex-end;max-width:80%;text-align:right"><div style="font-size:13px;color:#9a9aa3;line-height:1.4">${esc(m.en)}</div><div style="font-size:11px;color:#5c5c63;margin-top:2px">You</div></div>`
              : `<div class="in" style="--d:${i};max-width:88%"><div style="font-size:16px;color:#f4f4f6;line-height:1.4;letter-spacing:-.01em">${esc(m.en)}</div><div style="font-size:11.5px;color:#6e6e76;margin-top:3px;line-height:1.4">${esc(m.text)}</div></div>`,
        )
        .join('')
    : `<div class="in hint" style="--d:0">Open the chat. New messages show up here in English.</div>`;
  return {
    w: 560,
    r: 30,
    sh: 0.55,
    html: `
    <div class="ears" style="padding:0 14px"><span class="ear">${faceHtml(brokBot(), 22, 'sway')}Translating</span><span class="ear" style="font-size:11px;color:#c9c9d0">${dot('#2FD27A')}${esc(lang)} to English</span></div>
    <div class="body" style="padding:8px 18px 14px;display:flex;flex-direction:column;gap:12px">
      ${rows}
      <div class="in" style="--d:3;display:flex;align-items:center;gap:8px;margin-top:2px"><span class="hint" style="flex:1">Hold ⌥ and speak English, Brok types it in ${esc(typed)}</span><button class="btn" data-act="tr-off">Stop</button></div>
    </div>`,
  };
}
window.mascot.onTranslate(t => {
  const before = TR.items.length ? TR.items[TR.items.length - 1].id : '';
  TR = t || TR;
  const last = TR.items[TR.items.length - 1];
  if (TR.on && last && last.id !== before && last.side !== 'you') trUntil = Date.now() + 15000;
  if (!TR.on) trUntil = 0;
  render();
  setTimeout(render, 15100);
});
const readyRows = d =>
  D.ready.length
    ? `<div class="in" style="--d:${d};display:flex;flex-direction:column;gap:2px"><div class="cap">Ready for you</div>${D.ready
        .map(
          r => `
  <button class="row" style="height:44px" data-act="ready" data-id="${esc(r.id)}">
    <span style="width:28px;height:28px;flex:none;border-radius:8px;background:#161618;display:flex;align-items:center;justify-content:center;position:relative">${faceHtml(botOf(r.botId), 18)}${r.read ? '' : '<span style="position:absolute;top:-2px;right:-2px;width:7px;height:7px;border-radius:50%;background:#2A8CFF;box-shadow:0 0 0 2px #000"></span>'}</span>
    <span class="rt"><b>${esc(r.title)}</b><span>${esc(r.botName)} · ${ago(r.at)}</span></span>
    <span style="flex:none;font-size:12px;font-weight:600;color:#c9c9d0">Open</span>
  </button>`,
        )
        .join('')}</div>`
    : '';
function planRow(d) {
  const p = D.plan || {};
  if (p.out)
    return `<div class="in" style="--d:${d};font-size:12px;color:#FFB224">Out of Claude usage for now. Bots wait until it resets.</div>`;
  if (!(p.percent >= 80)) return '';
  return `<div class="in" style="--d:${d};display:flex;align-items:center;gap:10px;font-size:12px;color:#FFB224"><span style="flex:1">Plan at ${p.percent}% used</span><span class="bar" style="width:72px;height:4px;background:#2a2418"><i style="width:${p.percent}%;background:#FFB224"></i></span></div>`;
}

const spinner = (s = 13) =>
  `<svg width="${s}" height="${s}" viewBox="0 0 18 18"><circle cx="9" cy="9" r="7" stroke="#2a2a2e" stroke-width="2.5" fill="none"/><circle class="spin" cx="9" cy="9" r="7" stroke="#ff7fbf" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-dasharray="14 30"/></svg>`;
const MAC_EAR = 186;
function vMacLine() {
  const m = D.mac;
  const p = pendingItems.length;
  const right = p
    ? `<span class="ear" style="gap:6px;font-size:11px;color:#FFB224">${dot('#FFB224')}Needs you</span>`
    : `<span class="ear num" style="gap:6px;font-size:11px;color:#c9c9d0">${elapsed(m.startedAt)}${spinner()}</span>`;
  return {
    w: CAM + 2 * MAC_EAR,
    h: 34,
    r: 14,
    html: `<div class="ears wide"><span class="ear" style="font-size:11px">${faceHtml(brokBot(), 21, 'bob')}<span class="doing">${esc(m.doing)}</span></span>${right}</div>`,
  };
}
function vMac() {
  const m = D.mac;
  const steps = m.steps.length ? m.steps : [m.doing];
  return {
    w: 560,
    r: 32,
    sh: 0.55,
    html: `
    <div class="ears" style="padding:0 12px 0 16px"><span class="ear">${faceHtml(brokBot(), 20, 'bob')}Brok</span><span class="ear num" style="font-weight:500;color:#9a9aa3">${elapsed(m.startedAt)}</span></div>
    <div class="body" style="padding:10px 20px 18px;display:flex;flex-direction:column;gap:12px">
      <div class="in" style="--d:0;font-size:22px;line-height:1.1;font-weight:600;letter-spacing:-.02em">Using your <span class="sf" style="font-size:26px;color:#ff7fbf">Mac</span></div>
      <div class="in goal" style="--d:1">${esc(m.goal)}</div>
      <div class="in" style="--d:2;display:flex;flex-direction:column;gap:7px">${steps.map((s, i) => stepRow(s, i === steps.length - 1, '#ff7fbf')).join('')}</div>
      <div class="in" style="--d:3;display:flex;align-items:center;gap:10px;margin-top:2px"><button class="btn pri" data-act="mac-stop">Stop</button><span class="hint">Press Esc twice to stop, or click here to tell Brok something</span></div>
    </div>`,
  };
}
const stepRow = (s, now, c) =>
  `<div class="step ${now ? 'now' : 'done'}"><span class="sd" style="${now ? `background:${c}` : ''}">${now ? '' : '<svg width="9" height="9" viewBox="0 0 9 9"><path d="M1.5 4.8l2 2 4-5" stroke="#000" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>'}</span><span>${esc(s)}</span></div>`;

let pickHint = false;
window.mascot.onPickHint?.(on => {
  pickHint = !!on;
  render();
});
