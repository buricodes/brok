function workRows(d, list = D.working) {
  if (!list.length) return '';
  return `<div class="in" style="--d:${d};display:flex;flex-direction:column;gap:2px"><div class="cap">${list === D.working ? 'Working' : 'Also working'}</div>${list
    .map(
      w => `
    <button class="row" style="height:48px" data-act="bot" data-id="${esc(w.id)}">
      ${faceHtml(w, 26, 'bob')}
      <span class="rt"><b>${esc(w.name)}</b><span class="shim">${esc(w.step)}</span></span>
      <span class="num" style="flex:none;font-size:11px;color:#8d8d96">${elapsed(w.startedAt)}</span>
    </button>`,
    )
    .join('')}</div>`;
}
const workFace = w => (size, cls) => faceHtml(w, size, cls);
const matesOf = w => {
  const named = b => (new RegExp(`\\b${b.name.replace(/[^\w ]/g, '.')}\\b`, 'i').test(w.step) ? 0 : 1);
  return D.bots
    .filter(b => b.id !== w.id)
    .sort((a, b) => named(a) - named(b))
    .slice(0, 3)
    .map(workFace);
};
function workHero(d) {
  const [first, ...rest] = D.working;
  return (
    window.workKit.hero(first, {
      d,
      colour: colorOf(first),
      face: workFace(first),
      mates: matesOf(first),
      elapsed: elapsed(first.startedAt),
      done: rest.length ? 0 : 2,
    }) + workRows(d + 1, rest)
  );
}
function pendCard(d) {
  if (!pendingItems.length) return '';
  const it = pendingItems[0];
  curItem = it;
  const more =
    pendingItems.length > 1
      ? `<span style="color:#8d8d96;font-weight:500;letter-spacing:0;text-transform:none"> and ${pendingItems.length - 1} more</span>`
      : '';
  return `<div class="in" style="--d:${d}"><div class="cap" style="color:#FFB224">Needs you${more}</div>
    <div class="card">
      <div style="display:flex;align-items:center;gap:9px">${faceHtml(botOf(it.botId), 22, 'sway')}<span style="font-size:13px;font-weight:600">${askTitle(it)}</span></div>
      ${it.summary ? `<div style="font-size:12px;color:#b4b4bc;padding-left:31px;line-height:1.4;max-height:34px;overflow:hidden">${esc(it.summary)}</div>` : ''}
      <div style="display:flex;gap:6px;padding-left:31px;margin-top:4px">${askButtons(it, 0)}</div>
    </div></div>`;
}
let cardW = 520;
function vCard() {
  return {
    w: cardW,
    r: 32,
    sh: 0.55,
    html: `
    <div class="ears" style="padding:0 12px 0 16px"><span class="ear">${faceHtml(brokBot(), 20, 'hop')}Brok</span>
      <button class="icon" data-card="close" title="Close" aria-label="Close card"><svg width="10" height="10" viewBox="0 0 10 10"><path d="M2 2l6 6M8 2l-6 6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></button></div>
    <div class="body in" style="--d:0;padding:6px 20px 16px">${window.stage.cardHtml()}</div>`,
  };
}

const cardButton = () => {
  const t = window.stage.parked();
  return t
    ? `<button class="icon cardbtn" data-act="card-open" title="${esc(t)}" aria-label="Open card: ${esc(t)}"><svg width="13" height="11" viewBox="0 0 13 11"><rect x=".8" y=".8" width="11.4" height="9.4" rx="2.6" stroke="currentColor" stroke-width="1.5" fill="none"/><path d="M3.6 4.1h5.8M3.6 6.9h3.4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/></svg><i></i></button>`
    : '';
};

const quietNote = d =>
  `<div class="in" style="--d:${d};font-size:13px;color:#8d8d96;padding-top:4px">Nothing new to read yet.</div>`;
const twoCols = (
  left,
  right,
  foot,
) => `<div class="body" style="padding:8px 18px 18px;display:flex;flex-direction:column;gap:16px">
    <div style="display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:24px">
      <div style="display:flex;flex-direction:column;gap:14px;min-width:0">${left}</div>
      <div style="display:flex;flex-direction:column;gap:14px;min-width:0">${right}${planRow(3)}</div>
    </div>${foot}</div>`;

function vOpen() {
  const busy = D.working.length || pendingItems.length;
  const head = `<div class="ears" style="padding:0 12px 0 16px"><span class="ear">${faceHtml(brokBot(), 20, 'hop')}Brok</span>
    <span class="ear" style="gap:10px;font-weight:500;color:#9a9aa3">${D.working.length ? `<span style="display:flex;align-items:center;gap:6px">${dot('#2FD27A')}${D.working.length} working</span>` : ''}
    ${cardButton()}<button class="icon" data-act="app" title="Open Brok"><svg width="12" height="12" viewBox="0 0 12 12"><path d="M4.5 2H10v5.5M10 2 3 9" stroke="currentColor" stroke-width="1.6" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></button></span></div>`;
  if (!busy && window.dayKit.has(D.day)) {
    return {
      w: 860,
      r: 32,
      sh: 0.55,
      html: `${head}${twoCols(window.dayKit.glance(D.day, 0), readyRows(2) || quietNote(2), talkbar(6))}`,
    };
  }
  if (!busy) {
    const n = D.next;
    const sub = n
      ? `Nothing needs you. ${esc(botOf(n.botId).name)} runs next, ${esc(clock(n.at))}.`
      : 'Nothing needs you right now.';
    const title = `<div><div class="in" style="--d:0;font-size:22px;font-weight:600;letter-spacing:-.02em">All <span class="sf" style="font-size:26px">quiet</span></div>
      <div class="in" style="--d:1;font-size:13px;color:#9a9aa3;margin-top:4px">${sub}</div></div>`;
    if (D.ready.length)
      return { w: 760, r: 32, sh: 0.55, html: `${head}${twoCols(title, readyRows(2), talkbar(4))}` };
    return {
      w: 540,
      r: 32,
      sh: 0.55,
      html: `${head}<div class="body" style="padding:12px 18px 18px;display:flex;flex-direction:column;gap:14px">
      ${title}${planRow(3)}${talkbar(4)}</div>`,
    };
  }
  return {
    w: 800,
    r: 32,
    sh: 0.55,
    html: `${head}<div class="body" style="padding:10px 16px 16px;display:flex;flex-direction:column;gap:16px"><div style="display:grid;grid-template-columns:minmax(0,1.1fr) minmax(0,1fr);gap:24px">
    <div style="display:flex;flex-direction:column;gap:16px;min-width:0">${pendingItems.length ? pendCard(0) + workRows(1) : workHero(0)}</div>
    <div style="display:flex;flex-direction:column;gap:14px;min-width:0">${readyRows(2) || `<div class="in" style="--d:2;font-size:13px;color:#8d8d96;padding-top:4px">Nothing new to read yet.</div>`}${planRow(3)}</div></div>
    ${talkbar(4)}
  </div>`,
  };
}

function vBot() {
  const w = D.working.find(x => x.id === botView);
  const c = colorOf(w);
  const steps = w.steps.length ? w.steps : [w.step];
  return {
    w: 640,
    r: 32,
    sh: 0.55,
    html: `
    <div class="ears"><span class="ear" style="gap:8px"><button class="icon" data-act="back" title="Back"><svg width="12" height="12" viewBox="0 0 12 12"><path d="M7.5 2.5L4 6l3.5 3.5" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg></button>${faceHtml(w, 20, 'bob')}${esc(w.name)}</span>
      <span class="ear" style="gap:10px;font-weight:500;color:#9a9aa3"><span class="num">${elapsed(w.startedAt)}</span><button class="btn stop" data-act="stop" data-id="${esc(w.id)}">Stop</button></span></div>
    <div class="body" style="padding:10px 20px 18px;display:flex;flex-direction:column;gap:12px">
      <div class="in" style="--d:0;font-size:24px;line-height:1.1;font-weight:600;letter-spacing:-.022em">${esc(w.name)} is <span class="sf" style="font-size:28px;color:${c}">${esc(w.word)}</span></div>
      <div class="in" style="--d:1">${window.workKit.scene(w.kind, workFace(w), c, matesOf(w))}</div>
      <div class="in" style="--d:1;display:flex;flex-direction:column;gap:7px">${steps.map((s, i) => stepRow(s, i === steps.length - 1, c)).join('')}</div>
      <div class="in" style="--d:2;display:flex;gap:8px;margin-top:4px"><button class="btn pri" data-act="chat" data-id="${esc(w.id)}">Open chat</button><button class="btn" data-act="watch" data-id="${esc(w.id)}">Watch its screen</button></div>
    </div>`,
  };
}
