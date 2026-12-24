function closeSide() {
  sideMode = null;
  $('side').classList.remove('open');
  delete $('sideBody').dataset.for;
  clearTimeout(closeSide.t);
  closeSide.t = setTimeout(() => {
    if (!sideMode) {
      $('side').className = '';
      $('sideBody').innerHTML = '';
    }
  }, 260);
  renderTop();
}
const SIDE_TABS = [
  ['info', 'Details'],
  ['background', 'Background'],
  ['library', 'Library'],
  ['computer', 'Computer'],
];
function movePill(snap) {
  const bar = $('sideBody').querySelector('.t-tabs');
  if (!bar) return;
  const on = bar.querySelector('[aria-selected="true"]');
  const pill = bar.querySelector('.t-tabs-pill');
  if (!on) return;
  if (snap) {
    pill.style.transition = 'none';
  }
  pill.style.transform = `translateX(${on.offsetLeft}px)`;
  pill.style.width = on.offsetWidth + 'px';
  if (snap) {
    pill.offsetWidth;
    pill.style.transition = '';
  }
}
const fmtSize = n =>
  n < 1024 ? n + ' B' : n < 1048576 ? Math.round(n / 1024) + ' KB' : (n / 1048576).toFixed(1) + ' MB';
const fmtWhen = t => new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });
async function openSide(mode) {
  if (view !== 'chat') return;
  const a = byId(cur);
  if (a.room) mode = 'info';
  sideMode = mode;
  const sd = $('side');
  const body = $('sideBody');
  sd.className = 'open' + (mode === 'computer' && sd.classList.contains('wide') ? ' wide' : '');
  renderTop();
  $('sideTitle').textContent = '';
  const fresh = body.dataset.for !== cur;
  if (fresh) {
    body.dataset.for = cur;
    body.innerHTML = `<div class="bothead">${face(a, 's64')}<b>${esc(a.name)}</b>${a.room ? '' : `<div class="t-tabs" role="tablist"><span class="t-tabs-pill" aria-hidden="true"></span>${SIDE_TABS.map(([k, l]) => `<button class="t-tab" role="tab" data-tab="${k}" aria-selected="false">${l}</button>`).join('')}</div>`}</div><div id="tabBody"></div>`;
  }
  body
    .querySelectorAll('[data-tab]')
    .forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === mode)));
  movePill(fresh);
  const tb = $('tabBody');
  if (mode === 'computer') {
    tb.innerHTML = `<div class="screen"><div class="wake">${face(a, 's32')}<span>Waking up…</span></div></div><div class="cap">${esc(a.name)}'s screen</div>`;
    try {
      const st = await api('box', { agentId: cur, wake: true });
      if (sideMode !== 'computer' || body.dataset.for !== a.id) return;
      tb.querySelector('.screen').innerHTML = st?.vncUrl
        ? `<iframe src="${esc(viewUrl(st.vncUrl))}" tabindex="-1"></iframe>`
        : `<div class="wake"><span>${esc(a.name)} works directly on your computer. Start Docker Desktop to give each Bot its own computer.</span></div>`;
      if (st?.vncUrl)
        tb.querySelector('.cap').insertAdjacentHTML(
          'afterend',
          `<div class="toacts"><button class="btn pri" data-act="takeover">Take over</button><button class="btn" data-act="fresh-box">Start fresh</button></div>`,
        );
    } catch (e) {
      tb.querySelector('.screen').innerHTML = `<div class="wake"><span>${esc(e.message)}</span></div>`;
    }
    return;
  }
  if (mode === 'library') {
    tb.innerHTML = '<div class="notice">Loading…</div>';
    const { files } = await api('bot-files', { agentId: cur }).catch(() => ({ files: [] }));
    if (sideMode !== 'library' || body.dataset.for !== a.id) return;
    tb.innerHTML = files.length
      ? `<div class="libl">${files.map(f => `<button class="lib path" data-path="${esc(f.path)}" title="Click to open, Command click to show in Finder">${f.image ? `<img src="${esc(fileUrl(f.path))}" alt="" loading="lazy">` : `<span class="ic">${ICON.file}</span>`}<span class="nm"><b>${esc(f.name)}</b><small>${fmtWhen(f.at)} · ${fmtSize(f.size)}</small></span></button>`).join('')}</div>`
      : `<div class="notice" style="margin-top:24px">Nothing here yet. Files ${esc(a.name)} makes will show up here.</div>`;
    return;
  }
  if (mode === 'background') return drawBackground(a);
  const skills = a.room
    ? { skills: [] }
    : await api('skill-files', { agentId: cur }).catch(() => ({ skills: [] }));
  if (sideMode !== 'info' || body.dataset.for !== a.id) return;
  tb.innerHTML = `<div class="field"><label>Name</label><input id="eName" value="${esc(a.name)}"></div>
    <div class="field"><label>What it does</label><input id="ePurpose" value="${esc(a.purpose)}"></div>
    ${
      a.room
        ? ''
        : `<div class="field"><label>Instructions</label><textarea id="eDesc">${esc(a.description)}</textarea></div>
    <div class="field"><label>Face</label><div id="aboutPick"></div></div>`
    }
    <div style="display:flex;gap:8px;margin:4px 0 22px"><button class="btn pri" data-act="save-bot">Save</button>${a.id === S.main || a.room ? '' : `<button class="btn" data-act="share-bot">Share</button>`}${a.id === S.main ? '' : `<button class="btn red" data-act="delete-bot">Delete</button>`}</div>
    ${skills.skills?.length ? `<div class="group"><div class="lbl">Skills</div>${skills.skills.map(s => `<div class="line skill"><div class="nm"><b>${esc(s.name)}</b><small>${esc(s.description)}</small><span class="sk-acts"><button class="mini path" data-path="${esc(s.path)}" title="Click to open, Command click to show in Finder">Open</button><button class="mini" data-act="skill-see" data-skill="${esc(s.id)}">${s.earlier ? 'What changed' : 'Read it'}</button></span></div></div>`).join('')}</div>` : ''}`;
  aboutSel = BrokFaces.lookOf(a, S.main);
  const ap = $('aboutPick');
  if (ap) {
    ap.innerHTML = facePicker(aboutSel);
    ap.onclick = e => {
      const b = e.target.closest('[data-shape],[data-pick-color]');
      if (!b) return;
      if (b.dataset.shape) aboutSel.shape = b.dataset.shape;
      else aboutSel.color = b.dataset.pickColor;
      ap.innerHTML = facePicker(aboutSel);
    };
  }
}

const BG_ICON = {
  text: ICON.file,
  link: svg(
    '<path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1"/>',
  ),
  file: ICON.file,
};
async function drawBackground(a) {
  const tb = $('tabBody');
  const { items = [] } = await api('background', { agentId: a.id }).catch(() => ({}));
  if (sideMode !== 'background' || $('sideBody').dataset.for !== a.id) return;
  const keep = tb.querySelector('#bgText')?.value || '';
  tb.innerHTML = `<p class="bg-intro">Things ${esc(a.name)} keeps in mind for all its work: notes about you, a project, a link it should know, a file to read.</p>
    <div class="bg-add">
      <textarea id="bgText" rows="3" placeholder="Paste a note or a link" aria-label="Note or link for ${esc(a.name)}">${esc(keep)}</textarea>
      <div class="bg-row"><button class="btn" data-act="bg-file">Add a file</button><button class="btn pri" data-act="bg-add">Add</button></div>
    </div>
    ${
      items.length
        ? `<div class="bg-list">${items
            .map(
              i => `<div class="bg-item${i.missing ? ' gone' : ''}">
      <span class="ic">${BG_ICON[i.kind]}</span>
      <div class="nm">${i.kind === 'link' ? `<a href="${esc(i.url)}" target="_blank" rel="noopener">${esc(i.title)}</a>` : i.kind === 'file' ? `<button class="path" data-path="${esc(i.path)}">${esc(i.title)}</button>` : `<b>${esc(i.title)}</b>`}
        <small>${i.kind === 'text' ? esc(i.text.length > 140 ? i.text.slice(0, 137) + '…' : i.text) : i.missing ? 'This file has moved or been deleted' : fmtWhen(i.at)}</small></div>
      <button class="x" data-act="bg-remove" data-bg="${esc(i.id)}" aria-label="Remove ${esc(i.title)}">×</button></div>`,
            )
            .join('')}</div>`
        : `<div class="notice" style="text-align:left;margin-top:6px">Nothing yet.</div>`
    }`;
}
async function bgAdd(body) {
  const a = byId(cur);
  try {
    await api('background-add', { agentId: a.id, ...body });
    if (!body.path) $('bgText').value = '';
    drawBackground(a);
  } catch (e) {
    toast(e.message);
  }
}
function bgFile() {
  const pick = Object.assign(document.createElement('input'), { type: 'file', multiple: true });
  pick.onchange = async () => {
    for (const f of [...pick.files]) {
      try {
        const b = await api('upload-begin', { agentId: cur, name: f.name, size: f.size });
        const r = await fetch(b.url, { method: 'PUT', body: f });
        if (!r.ok) throw new Error('Upload failed');
        const done = await api('upload-done', { token: b.token });
        await bgAdd({ path: done.path, name: f.name });
      } catch (e) {
        toast(e.message);
      }
    }
  };
  pick.click();
}
