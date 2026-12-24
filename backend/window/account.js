const sicon = d =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const SICON = {
  gear: sicon(
    '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  ),
  brain: sicon(
    '<path d="M12 5a3 3 0 0 0-5.6-1.5A3 3 0 0 0 4 8a3 3 0 0 0 0 5 3 3 0 0 0 2.4 4.5A3 3 0 0 0 12 19z"/><path d="M12 5a3 3 0 0 1 5.6-1.5A3 3 0 0 1 20 8a3 3 0 0 1 0 5 3 3 0 0 1-2.4 4.5A3 3 0 0 1 12 19z"/>',
  ),
  key: sicon('<circle cx="7.5" cy="15.5" r="3.5"/><path d="M10 13l9-9M16 7l2 2M14 9l2 2"/>'),
  smile: sicon('<circle cx="12" cy="12" r="9"/><path d="M8.5 14a4 4 0 0 0 7 0M9 9.5h.01M15 9.5h.01"/>'),
  check: sicon('<circle cx="12" cy="12" r="9"/><path d="m8.5 12 2.5 2.5 4.5-5"/>'),
  shield: sicon('<path d="M12 3 5 6v6c0 4 3 7 7 9 4-2 7-5 7-9V6z"/><path d="m9 12 2 2 4-4"/>'),
  plug: sicon('<path d="M9 3v5M15 3v5M7 8h10v3a5 5 0 0 1-10 0zM12 16v5"/>'),
  image: sicon(
    '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="1.6"/><path d="m21 16-5-5-9 9"/>',
  ),
  phone: sicon('<rect x="7" y="3" width="10" height="18" rx="2.5"/><path d="M11 18h2"/>'),
  user: sicon('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
  lock: sicon('<rect x="5" y="11" width="14" height="10" rx="2.5"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>'),
  gauge: sicon('<path d="M4 18a9 9 0 1 1 16 0"/><path d="m12 13 4-4"/>'),
};
const PREF = {
  get: k => localStorage.getItem('brok.' + k),
  set: (k, v) => localStorage.setItem('brok.' + k, v),
};
const prefOn = (k, dflt) => (PREF.get(k) === null ? dflt : PREF.get(k) === '1');
function applyPrefs() {
  $('input').spellcheck = prefOn('spell', true);
}
function openSettings(page) {
  closeMenu();
  BrokSettings.open(page || 'general');
}
function openSetup() {
  modal(
    `<div class="setup"><iframe src="/brok/setup" title="Set up Brok"></iframe><button class="round sclose" data-act="close" aria-label="Close setup"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>`,
  ).classList.add('dim');
}
let acctCache = null;
let upd = null;
let setupLeft = [];
const leftText = () => `${setupLeft.length} left`;
const loadLeft = () =>
  api('welcome-left')
    .then(x => {
      setupLeft = x.left || [];
      const r = $('leftRow');
      if (r) {
        r.hidden = !setupLeft.length;
        r.querySelector('.pc').textContent = leftText();
      }
    })
    .catch(() => {});
const UPICON =
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>';
async function loadUpdate() {
  upd = await get('/brok/update').catch(() => upd);
  const b = $('updBtn');
  if (!b || !upd) return;
  b.hidden = !upd.available;
  b.innerHTML = upd.installing
    ? '<span class="ic"><i></i></span><span class="nm">Updating Brok…</span>'
    : `<span class="ic">${UPICON}</span><span class="nm">Brok ${esc(upd.latest || '')}</span><span class="go">Update</span>`;
}
function updateDialog() {
  if (!upd) return;
  const notes = (upd.notes || '').replace(/^\s*\*\*New in Brok [^*]*\*\*\s*/, '');
  const fine = upd.canInstall
    ? 'Brok closes for a moment while it updates, then opens again. Your Bots, chats and settings stay as they are.'
    : `This copy of Brok was not set up with the installer. Run the install command again to update, or download it from <a href="${esc(upd.url)}" target="_blank">the release page</a>.`;
  const m =
    modal(`<div class="card upd"><h2>Brok ${esc(upd.latest)} is ready</h2><p class="sub">You have ${esc(upd.current)}</p>
    ${notes ? `<div class="relnotes" tabindex="0" role="region" aria-label="What is new">${md(notes)}</div>` : ''}
    <p class="fine">${fine}</p>
    <div class="acts"><button class="btn" data-act="close">Later</button>${upd.canInstall ? '<button class="btn pri" id="updGo">Update now</button>' : ''}</div></div>`);
  const go = m.querySelector('#updGo');
  if (go)
    go.onclick = async () => {
      go.disabled = true;
      go.textContent = 'Updating…';
      try {
        await post('/brok/update/install', {});
        toast('Updating Brok. It will open again in a moment.');
        closeModal();
        loadUpdate();
      } catch (e) {
        toast(e.message);
        go.disabled = false;
        go.textContent = 'Update now';
      }
    };
}
const acctRow = a =>
  `${SICON.gauge}<span class="em">${esc(a?.name || 'Claude account')}</span>${a?.percent ? `<span class="pc">${a.percent}% used</span>` : ''}`;
function meMenu(anchor) {
  popMenu(
    anchor,
    `<div class="acctrow" id="acctRow">${acctRow(acctCache)}</div>
    <button id="leftRow" data-act="finish-setup"${setupLeft.length ? '' : ' hidden'}>${SICON.check}Finish setting up<span class="pc">${leftText()}</span></button>
    <button data-act="mobile">${SICON.phone}Get Brok for mobile</button><button data-set="general">${SICON.gear}Settings</button><hr>
    <button data-set="keys">${SICON.user}Add account</button>`,
    'left',
  );
  loadLeft();
  api('account')
    .then(a => {
      acctCache = a;
      const r = $('acctRow');
      if (r) r.innerHTML = acctRow(a);
    })
    .catch(() => {});
}

function modal(html) {
  const m = $('modal');
  m.classList.remove('dim');
  m.innerHTML = html;
  m.classList.add('show');
  return m;
}
const closeModal = () => {
  BrokSettings.leave();
  $('modal').classList.remove('show');
  leaveLook();
};
