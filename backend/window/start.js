$('searchBtn').onclick = () => Finder.open();
$('newBtn').onclick = () => openPage('hire');
$('meBtn').onclick = e => {
  e.stopPropagation();
  $('menu').classList.contains('show') ? closeMenu() : meMenu($('meBtn'));
};
$('connectBtn').onclick = () => openSettings('plugins');
$('send').onclick = send;
$('attach').onclick = e =>
  dictating()
    ? Dictate.cancel()
    : $('menu').classList.contains('show')
      ? closeMenu()
      : popMenu(
          e.currentTarget,
          `<button data-act="add-files">${ICON.file}Add files</button>${window.brokWindow ? `<button data-act="add-folder">${ICON.folder}Add a folder</button>` : ''}<button data-act="point-at">${ICON.point}Point at something</button><button data-act="grab-area">${ICON.area}Show part of the screen</button>`,
        );
$('modelBtn').onclick = e => {
  e.stopPropagation();
  $('menu').classList.contains('show') ? closeMenu() : modelMenu($('modelBtn'));
};
$('file').onchange = e => {
  addFiles([...e.target.files]);
  e.target.value = '';
};
$('sideClose').onclick = closeSide;
$('sideWide').onclick = () => $('side').classList.toggle('wide');
$('input').addEventListener('input', () => {
  grow();
  renderComposer();
  clearTimeout(saveDraft.t);
  saveDraft.t = setTimeout(() => {
    saveDraft();
    renderList();
  }, 600);
});
$('input').addEventListener('keydown', e => {
  if (
    e.key === 'Enter' &&
    !e.shiftKey &&
    !e.isComposing &&
    (!prefOn('cmdEnter', false) || e.metaKey || e.ctrlKey)
  ) {
    e.preventDefault();
    if ($('input').value.trim() || pending.length) send();
  }
});
$('input').addEventListener('paste', e => {
  if (e.clipboardData?.files.length && takeTransfer(e.clipboardData)) return e.preventDefault();
  const text = e.clipboardData?.getData('text/plain') || '';
  if (text.length > PASTE_MAX && !dictating()) {
    e.preventDefault();
    addPaste(text);
  }
});
addEventListener('keydown', e => {
  if (e.key === 'Escape' && TO.id) return;
  if (e.key === 'Escape' && find.open && e.target.closest?.('#findbar')) return closeFind();
  if (e.key === 'Escape') {
    if ($('modal').classList.contains('show')) closeModal();
    else if ($('menu').classList.contains('show')) closeMenu();
    else if (sideMode) closeSide();
  }
  if (e.metaKey && e.key === 'k') {
    e.preventDefault();
    Finder.open();
  }
  if (e.metaKey && e.key === 'f' && view === 'chat') {
    e.preventDefault();
    openFind();
  }
  if (e.metaKey && e.key === 'n') {
    e.preventDefault();
    openPage('hire');
  }
  if (e.metaKey && e.key === ',') {
    e.preventDefault();
    openPage('settings');
  }
});
(async () => {
  if (document.readyState === 'loading')
    await new Promise(r => document.addEventListener('DOMContentLoaded', r, { once: true }));
  applyPrefs();
  api('account')
    .then(x => {
      acctCache = x;
    })
    .catch(() => {});
  setTimeout(loadLeft, 1500);
  loadUpdate();
  setInterval(loadUpdate, 30 * 60_000);
  $('updBtn').onclick = () => updateDialog();
  await refresh();
  const status = await get('/brok/status').catch(() => ({}));
  connect();
  BrokMeet.boot();
  BrokTasks.news();
  if (!status.setupDone) {
    await openAgent(S.main);
    window.brokReady = true;
    return BrokWelcome.open();
  }
  if (status.needsSetup) {
    window.brokReady = true;
    return openSetup();
  }
  await openAgent(localStorage.getItem('brokCur') || S.main);
  window.brokReady = true;
})();
