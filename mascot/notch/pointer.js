async function post(method, payloadObj) {
  const r = await fetch(RPC(method), {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(payloadObj),
  });
  return r.json();
}

function bufToB64(buf) {
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000)
    bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
function cleanForSpeech(t, most = 800) {
  return String(t || '')
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/[*_#>]/g, '')
    .replace(
      /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2190}-\u{21FF}\u{2B00}-\u{2BFF}\u{FE00}-\u{FE0F}\u{200D}\u{2300}-\u{23FF}]/gu,
      '',
    )
    .replace(/^\s*[-•]\s*/gm, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, most);
}

let overPanel = false;
document.addEventListener('mousemove', e => {
  const r = notch.getBoundingClientRect();
  const M = 4;
  const menu = window.CtxMenu?.rect();
  const near =
    !!menu &&
    e.clientX >= menu.left - 28 &&
    e.clientX <= menu.right + 28 &&
    e.clientY >= menu.top - 40 &&
    e.clientY <= menu.bottom + 28;
  const over = near || (e.clientX >= r.left - M && e.clientX <= r.right + M && e.clientY <= r.bottom + M);
  if (menu && !over) window.CtxMenu.close();
  const cx = r.left + r.width / 2;
  const cy = r.top + 16;
  document.documentElement.style.setProperty(
    '--ex',
    (Math.max(-1, Math.min(1, (e.clientX - cx) / 260)) * 2.2).toFixed(2) + 'px',
  );
  document.documentElement.style.setProperty(
    '--ey',
    (Math.max(-1, Math.min(1, (e.clientY - cy) / 200)) * 1.8).toFixed(2) + 'px',
  );
  if (over && lastView === 'ask') attnUntil = Math.max(attnUntil, Date.now() + 4000);
  if (lastView === 'closed' && !hovering && !near) {
    const top = r.top;
    const inside = window.peekKit.move({
      root: body,
      x: e.clientX,
      y: e.clientY,
      top,
      over,
      rest: r.width,
      say: peekSay,
      open: openPeek,
      middle: () => {
        window.peekKit.hide();
        hovering = true;
        render();
      },
    });
    if (inside !== overPanel) {
      overPanel = inside;
      window.mascot.setInteractive(inside);
    }
    return;
  }
  if (!over && window.peekKit.justOpened()) return;
  if (over && !hovering && !hoverTimer)
    hoverTimer = setTimeout(() => {
      hoverTimer = null;
      hovering = true;
      render();
    }, 110);
  if (!over) {
    clearTimeout(hoverTimer);
    hoverTimer = null;
    if (hovering) {
      hovering = false;
      botView = null;
      weekOpen = false;
      cardW = 520;
      window.stage.fold();
      render();
    }
  }
  const live = over;
  if (live !== overPanel) {
    overPanel = live;
    window.mascot.setInteractive(live);
  }
});
function stopMac() {
  macStopped = true;
  fetch(`${BASE}/brok/mac/stop`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: '{}',
  }).catch(() => {});
  D.mac = null;
  flash = { text: 'Stopped', until: Date.now() + 3000 };
  render();
}
function startTalk() {
  if (readingOut) return stopReadingOut();
  holdMode = false;
  if (convo) return endConvo(true);
  if (speaking || state === 'speaking') return void hush();
  if (state === 'listening') stopListening();
  else if (!busyRecording && !finishing) {
    convo = true;
    followUp = false;
    cue('listen');
    setTimeout(() => {
      if (convo) startListening();
    }, 120);
  }
}
let pressStopped = false;
notch.addEventListener('pointerdown', e => {
  pressStopped = false;
  if (
    e.button ||
    e.ctrlKey ||
    !(state === 'speaking' || (lastView === 'done' && curAudio)) ||
    e.target.closest('[data-act]')
  )
    return;
  pressStopped = true;
  if (lastView === 'done') stopAudio();
  else startTalk();
});
notch.addEventListener('click', e => {
  if (pressStopped) {
    pressStopped = false;
    return;
  }
  const el = e.target.closest('[data-act]');
  if (el) return act(el.dataset.act, el.dataset, e);
  if (['bot', 'done', 'card', 'meetAsk', 'meetDone'].includes(lastView)) return;
  if (window.meetKit.isLive() && !D.mac && ['closed', 'meet'].includes(lastView))
    return openApp({ page: 'meeting' });
  startTalk();
});
