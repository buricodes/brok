function vAsk() {
  const i = 0;
  const it = pendingItems[i];
  curItem = it;
  const b = botOf(it.botId);
  const more = pendingItems.length > 1 ? ` · 1 of ${pendingItems.length}` : '';
  return {
    w: 580,
    r: 32,
    sh: 0.55,
    html: `
    <div class="ears" style="padding:0 14px"><span class="ear">${faceHtml(b, 22, 'sway ringed')}${esc(it.botName)}</span><span class="ear" style="font-size:11px;color:#FFB224">${dot('#FFB224')}Needs you${more}</span></div>
    <div class="body" style="padding:10px 18px 16px">
      <div class="in" style="--d:0;font-size:16px;font-weight:600;letter-spacing:-.015em">${askTitle(it)}</div>
      ${it.summary ? `<div class="quote in" style="--d:1;margin-top:8px">${esc(it.summary)}</div>` : ''}
      <div class="in" style="--d:2;margin-top:10px;display:flex;align-items:center;gap:8px">${askButtons(it, i)}<span class="hint" style="margin-left:auto">${decisive(it) ? 'or click here and say yes or no' : ''}</span></div>
    </div>`,
  };
}

function vAnswer(a, bot) {
  return {
    w: 480,
    r: 28,
    sh: 0.6,
    html: `<div class="answ"><div class="hd">${faceHtml(bot, 34)}<div class="in" style="--d:0"><b>${esc(a.title)}</b><small>${esc(a.about)}</small></div></div>
      <p class="in" style="--d:1">${esc(cleanForReading(a.message))}</p>
      <div class="do in" style="--d:2"><button class="btn pri" data-act="alert-open">Open chat</button><button class="btn" data-act="alert-copy">Copy</button><button class="btn" data-act="alert-later">Later</button></div></div>`,
  };
}
function vDone() {
  const a = alertNow;
  const b = a.botId ? botOf(a.botId) : brokBot();
  if (a.kind === 'answer') return vAnswer(a, b);
  return {
    w: 470,
    r: 30,
    sh: 0.55,
    html: `
    <div class="ears" style="padding:0 14px">${faceHtml(b, 22, 'ear')}<span class="ear">${a.fault || a.kind === 'trick' ? dot('#FFB224') : a.kind === 'watch' ? dot('#FF7FBF') : check('#2FD27A', '#000')}</span></div>
    <div class="body" style="padding:6px 16px 16px 18px;display:flex;align-items:center;gap:12px">
      <div class="in" style="--d:0;flex:1;min-width:0">
        <div style="font-size:15px;font-weight:600;letter-spacing:-.015em">${esc(a.title || a.botName)}</div>
        ${a.kind === 'watch' && a.to ? `<div class="wch${(a.from + a.to).length > 26 ? ' long' : ''}">${a.from ? `<s>${esc(a.from)}</s>` : ''}<b>${esc(a.to)}</b></div>` : `<div style="font-size:12px;color:#9a9aa3;margin-top:2px;line-height:1.4;max-height:34px;overflow:hidden">${esc(a.message)}</div>`}
      </div>
      <button class="btn pri in" style="--d:1" data-act="alert-open">${a.kind === 'trick' ? 'See what it said' : 'Open'}</button>
      <button class="btn in" style="--d:2" data-act="alert-later">${a.kind === 'trick' ? 'Fine' : 'Later'}</button>
    </div>`,
  };
}

function vTalk() {
  const polish = body.dataset.polish === '1';
  const dictation = dictateMode;
  const finished = body.dataset.done === '1';
  const label = finished
    ? 'Done'
    : state === 'listening'
      ? dictation
        ? commandMode
          ? 'Command'
          : 'Dictating'
        : 'Listening'
      : state === 'thinking'
        ? polish
          ? 'Polishing'
          : dictation
            ? 'Typing'
            : 'Thinking'
        : alerting
          ? 'Brok'
          : 'Brok';
  const hint =
    state === 'listening'
      ? holdMode
        ? dictation
          ? D.language && !commandMode
            ? `Let go to type it in ${esc(D.language)}`
            : 'Let go to type it'
          : 'Let go when you are done'
        : 'Click to stop · Brok answers out loud'
      : state === 'speaking' && barge?.stop
        ? `Just talk to cut in · click to ${convo ? 'end' : 'stop'}`
        : state === 'speaking'
          ? 'Click to stop'
          : '';
  const right = finished
    ? `<span class="ear">${check('#2FD27A', '#000', 16)}</span>`
    : state === 'thinking'
      ? `<svg class="ear" width="16" height="16" viewBox="0 0 18 18"><circle cx="9" cy="9" r="7" stroke="#2a2a2e" stroke-width="2.5" fill="none"/><circle class="spin" cx="9" cy="9" r="7" stroke="#ff7fbf" stroke-width="2.5" fill="none" stroke-linecap="round" stroke-dasharray="14 30"/></svg>`
      : `<span class="eq ear"><span></span><span></span><span></span><span></span><span></span></span>`;
  return {
    w: dictation ? 560 : 680,
    r: 34,
    sh: 0.55,
    html: `
    <div class="ears" style="padding:0 16px"><span class="ear" style="color:#ff7fbf">${faceHtml(brokBot(), 22, 'talking')}${label}</span>${right}</div>
    <div class="body" style="padding:10px 22px 16px">
      <div class="words in" style="--d:0"></div>
      ${hint ? `<div class="hint in" style="--d:1;margin-top:10px">${hint}</div>` : ''}
    </div>`,
  };
}

let sayKey = null;
function paintWords() {
  const box = content.querySelector('.words');
  if (!box) return;
  const saying = state === 'speaking' && speakWords.length;
  const heard = !saying && liveWords && liveWords.length;
  box.dataset.mode = saying
    ? 'say'
    : heard
      ? state === 'listening'
        ? 'hear'
        : body.dataset.done === '1'
          ? 'done'
          : 'tidy'
      : state === 'thinking' && body.dataset.done !== '1'
        ? 'wait'
        : 'note';
  if (!saying && !heard) {
    sayKey = null;
    if (box.textContent !== statusText) box.textContent = statusText;
    return;
  }
  if (!box.firstElementChild || (saying && sayKey !== speakWords)) box.textContent = '';
  sayKey = saying ? speakWords : null;
  const list = saying ? speakWords : liveWords;
  list.forEach((word, i) => {
    let el = box.children[i];
    if (!el || (changedFrom && !changedFrom.has(normWords(word)))) {
      const made = document.createElement('span');
      made.className = 'w new';
      made.textContent = word;
      if (saying) made.style.animationDelay = Math.min(i * 22, 400) + 'ms';
      if (el) el.replaceWith(made);
      else box.append(made, ' ');
      el = made;
    } else if (el.textContent !== word) el.textContent = word;
    el.classList.toggle('soft', !saying && i >= softFrom);
    el.classList.toggle('ahead', !!saying && i > speakAt);
    el.classList.toggle('at', !!saying && i === speakAt);
  });
  while (box.children.length > list.length) box.lastElementChild.remove();
  const at = saying ? box.children[Math.max(0, speakAt)] : box.lastElementChild;
  const top = at.offsetTop - box.clientHeight + at.offsetHeight + (saying ? 28 : 0);
  box.scrollTop = top;
  box.classList.toggle('over', top > 2 && box.scrollHeight > box.clientHeight + 2);
}
