function vClosed() {
  if (pickHint)
    return {
      w: CAM + 2 * 150,
      h: 34,
      r: 14,
      html: `<div class="ears wide">${faceHtml(brokBot(), 21, 'ear hop')}<span class="ear" style="gap:6px;font-size:11px;color:#c9c9d0">${dot('#FF4FA3')}Point, then tap Control</span></div>`,
    };
  if (D.mac) return vMacLine();
  if (window.meetKit.line() && !(flash && Date.now() < flash.until))
    return window.meetKit.closed(
      CAM,
      pendingItems.length
        ? `<span class="ear" style="gap:6px;font-size:11px;color:#FFB224">${dot('#FFB224')}<span class="wd">Needs you</span></span>`
        : '',
    );
  const w = D.working;
  const p = pendingItems.length;
  const fl = flash && Date.now() < flash.until;
  if (!w.length && !p && !fl) {
    const n = D.next;
    const de = window.dayKit.ear(D.day);
    const soon = D.day?.soon;
    const mins = soon ? Math.max(1, Math.round((soon.start - Date.now()) / 60000)) : 0;
    if (soon && soon.start > Date.now()) {
      const t = `${soon.title.length > 22 ? soon.title.slice(0, 21).trimEnd() + '…' : soon.title} in ${mins} min`;
      return {
        w: Math.round(CAM + 2 * Math.max(44, 30 + t.length * 6.4)),
        h: 34,
        r: 14,
        html: `<div class="ears wide">${faceHtml(brokBot(), 21, 'ear hop')}<span class="ear num" style="gap:6px;font-size:11px;color:#c9c9d0" title="${esc(soon.title)}">${dot(mins <= 2 ? '#FFB224' : '#B26BFF')}<span class="wd">${esc(t)}</span></span></div>`,
      };
    }
    const right = window.stage.hasCard()
      ? cardEar()
      : unreadCount
        ? `<span class="ear" data-peek="new" data-act="peek" data-key="new" style="gap:6px;font-size:11px;color:#c9c9d0">${dot('#2A8CFF')}${unreadCount}<span class="wd" style="margin-left:-3px">new</span></span>`
        : de
          ? de.html
          : n
            ? `<span class="ear num" data-peek="next" style="gap:5px;font-size:11px;color:#c9c9d0">${faceHtml(botOf(n.botId), 14, 'sleep')}<span class="wd">${esc(clock(n.at))}</span></span>`
            : '';
    if (TR.on)
      return {
        w: CAM + 2 * 100,
        h: 34,
        r: 14,
        html: `<div class="ears wide">${faceHtml(brokBot(), 21, 'ear hop')}<span class="ear" style="gap:6px;font-size:11px;color:#c9c9d0">${dot('#2FD27A')}<span class="wd">Translating</span></span></div>`,
      };
    const earR = window.stage.hasCard()
      ? 22
      : unreadCount
        ? 19 + (String(unreadCount).length + 4) * 6.6
        : de
          ? de.w
          : n
            ? 56
            : 0;
    return {
      w: Math.round(CAM + 2 * Math.max(44, earR + 12)),
      h: 34,
      r: 14,
      html: `<div class="ears wide">${faceHtml(brokBot(), 21, 'ear hop')}${right}</div>`,
    };
  }
  const shown = w.length ? w.slice(0, 4) : p ? [botOf(pendingItems[0].botId)] : [brokBot()];
  const left = `<div class="ear stack">${shown.map(b => `<span class="spot" data-peek="bot:${esc(b.id)}" data-act="peek" data-key="bot:${esc(b.id)}">${faceHtml(b, 21, w.length ? 'bob' : 'sway')}</span>`).join('')}</div>`;
  const right = p
    ? `<span class="ear" data-peek="needs" data-act="peek" data-key="needs" style="gap:6px;font-size:11px;color:#FFB224">${dot('#FFB224')}${p}</span>`
    : fl
      ? `<span class="ear" style="gap:6px;font-size:11px">${check('#2FD27A', '#000', 14)}<span class="wd" style="color:#e9e9ee">${esc(flash.text)}</span></span>`
      : window.stage.hasCard()
        ? cardEar()
        : `<span class="ear num" style="gap:6px;font-size:11px;color:#c9c9d0">${w.length}<svg width="13" height="13" viewBox="0 0 18 18"><circle cx="9" cy="9" r="7" stroke="#2a2a2e" stroke-width="2.5" fill="none"/><circle class="spin" cx="9" cy="9" r="7" stroke="#f4f4f6" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-dasharray="14 30"/></svg></span>`;
  const earL = 21 + (shown.length - 1) * 21;
  const earR = fl ? 20 + flash.text.length * 7 : 40;
  return {
    w: CAM + 2 * (Math.max(earL, earR) + 16),
    h: 34,
    r: 14,
    html: `<div class="ears wide">${left}${right}</div>`,
  };
}

const peekTime = t => `<span class="t">${esc(t)}</span>`;
function peekSay(key) {
  if (key.startsWith('bot:')) {
    const id = key.slice(4);
    const w = D.working.find(x => x.id === id);
    const ask = pendingItems.find(p => p.botId === id);
    if (ask) return { ink: '#FFB224', html: `<span class="what">${askTitle(ask)}</span>` };
    if (!w) return null;
    const step =
      w.step && w.step !== 'Thinking'
        ? `<span class="more">, ${esc(w.step.charAt(0).toLowerCase() + w.step.slice(1))}</span>`
        : '';
    return {
      ink: colorOf(w),
      html: `<span class="what">${esc(w.name)} is <span class="sf" style="color:color-mix(in srgb, ${colorOf(w)} 68%, #fff)">${esc(w.word)}</span>${step}</span>${peekTime(elapsed(w.startedAt).replace(/m$/, ' min'))}`,
    };
  }
  if (key === 'needs' && pendingItems.length)
    return {
      ink: '#FFB224',
      html: `<span class="what">${askTitle(pendingItems[0])}</span>${pendingItems.length > 1 ? peekTime(`and ${pendingItems.length - 1} more`) : ''}`,
    };
  if (key === 'new' && unreadCount) {
    const it = D.ready[0];
    return {
      ink: '#2A8CFF',
      html: it
        ? `<span class="what">${esc(it.title)}</span>${peekTime(it.botName)}`
        : `<span class="what">${unreadCount} new in your inbox</span>`,
    };
  }
  if (key === 'next' && D.next)
    return {
      ink: colorOf(botOf(D.next.botId)),
      html: `<span class="what">${esc(botOf(D.next.botId).name)} runs ${esc(D.next.name)}</span>${peekTime(clock(D.next.at))}`,
    };
  if (key === 'card' && window.stage.parked())
    return { ink: '#ff7fbf', html: `<span class="what">${esc(window.stage.parked())}</span>` };
  return null;
}
function openPeek(key) {
  const id = key.startsWith('bot:') ? key.slice(4) : '';
  window.peekKit.opened();
  window.peekKit.hide();
  hovering = true;
  botView = id && !pendingItems.some(p => p.botId === id) && D.working.some(w => w.id === id) ? id : null;
  if (key === 'card') {
    cardW = 520;
    window.stage.reopen();
  }
  render();
}
window.peekKit.onOpen = openPeek;
window.topBar.onChange = () => render();
