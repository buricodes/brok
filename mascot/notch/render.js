let panelKey = '';
function sharePanel(w, h, shift = 0) {
  const top = parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--top-offset')) || 0;
  const r = { x: Math.round((innerWidth - w) / 2 + shift), y: top, width: w, height: h };
  const key = JSON.stringify(r);
  if (key !== panelKey) {
    panelKey = key;
    window.mascot.setPanel(r);
  }
}

function render() {
  const v = viewName();
  if (v !== 'ask' && v !== 'open') curItem = null;
  const o = {
    closed: vClosed,
    ask: vAsk,
    done: vDone,
    talk: vTalk,
    open: vOpen,
    bot: vBot,
    tr: vTr,
    mac: vMac,
    card: vCard,
    send: window.sendKit.draw,
    meet: () => window.meetKit.live(),
    meetAsk: () => window.meetKit.ask(faceHtml(brokBot(), 34, 'hop')),
    meetDone: () => window.meetKit.done(faceHtml(brokBot(), 34, 'hop')),
    nudge: () => window.dayKit.nudge(nudgeShow.n),
    week: () => window.dayKit.week(WK),
    dayEnd: () =>
      window.dayKit.summary(
        D.day,
        daySum,
        new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }),
      ),
  }[v]();
  body.dataset.view = v;
  if (v !== 'closed') window.peekKit.hide();
  body.dataset.pending = pendingItems.length ? '1' : '0';
  if (v !== lastView) {
    lastView = v;
    content.classList.add('fresh');
    clearTimeout(freshTimer);
    freshTimer = setTimeout(() => content.classList.remove('fresh'), 800);
  }
  const room = v === 'closed' && !pickHint ? window.topBar.room(o.w) : null;
  const side = room ? `${room.left}${room.right}` : '00';
  if (side !== lastSide) {
    lastSide = side;
    body.dataset.slide = '1';
    clearTimeout(slideTimer);
    slideTimer = setTimeout(() => {
      body.dataset.slide = '0';
    }, 420);
  }
  body.dataset.left = side[0];
  body.dataset.right = side[1];
  if (room) o.w = room.w;
  notch.style.setProperty('--shift', (room ? room.shift : 0) + 'px');
  content.style.width = o.w + 'px';
  const before = lastHtml;
  if (o.html !== lastHtml) {
    const spoken = v === 'talk' && content.querySelector('.words');
    lastHtml = o.html;
    content.innerHTML = o.html;
    if (spoken) {
      for (const w of spoken.children) w.classList.remove('new');
      spoken.classList.remove('in');
      content.querySelector('.words').replaceWith(spoken);
    }
  }
  if (o.html !== before) window.workKit.settle(content, content.classList.contains('fresh'));
  if (v === 'talk') paintWords();
  if (v === 'send') window.sendKit.paint();
  window.meetKit.fill(content);
  window.topBar.settle(v, D, o.w);
  const h = o.h || Math.ceil(content.scrollHeight);
  notch.style.width = o.w + 'px';
  notch.style.height = h + 'px';
  if (side !== '00') window.peekKit.hide();
  else if (v === 'closed') window.peekKit.refresh(body, peekSay);
  sharePanel(o.w, h, room ? room.shift : 0);
  shell.style.setProperty('--r', (o.r || 12) + 'px');
  shell.style.setProperty('--sh', o.sh || 0);
}
window.stage.onChange = () => render();
window.dayKit.face = s => faceHtml(brokBot(), s, '');
window.stage.onTalk = () => {
  hovering = false;
  window.stage.fold();
  render();
  startTalk();
};
setInterval(() => {
  if (lastView !== 'talk') render();
}, 1000);
(function livelyLater() {
  setTimeout(
    () => {
      body.classList.add('lively');
      setTimeout(() => {
        body.classList.remove('lively');
        livelyLater();
      }, 1700);
    },
    6000 + Math.random() * 3000,
  );
})();
(function blinkLater() {
  setTimeout(
    () => {
      body.classList.add('blink');
      setTimeout(() => {
        body.classList.remove('blink');
        blinkLater();
      }, 260);
    },
    3800 + Math.random() * 2400,
  );
})();
