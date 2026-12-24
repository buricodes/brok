function pendingLoop() {
  refreshPending().finally(() =>
    setTimeout(pendingLoop, D.mac || convo ? 450 : window.meetKit.line() ? 900 : 1500),
  );
}

function loadShared(name, tries = 0) {
  const s = document.createElement('script');
  s.src = `${BASE}/brok/${name}`;
  s.onerror = () => {
    s.remove();
    if (tries < 60) setTimeout(() => loadShared(name, tries + 1), 3000);
  };
  document.head.appendChild(s);
}
loadShared('ctxmenu.js');
loadShared('ears.js');
loadShared('meetrec.js');
function loadFaces(tries = 0) {
  const s = document.createElement('script');
  s.src = `${BASE}/brok/faces.js`;
  s.onload = () => {
    lastHtml = '';
    render();
  };
  s.onerror = () => {
    s.remove();
    if (tries < 60) setTimeout(() => loadFaces(tries + 1), 3000);
  };
  document.head.appendChild(s);
}

loadFaces();
setState('idle');
setStatus('');
pollTranscript();
pollAlerts();
pendingLoop();
window.mascot.onTopOffset(px => document.documentElement.style.setProperty('--top-offset', `${px}px`));
