const viewUrl = u => u + '&view_only=1';
const TO = { id: null };
function drawTakeover() {
  const a = byId(TO.id);
  if (!a) return;
  const ho = S.handoffs[a.id];
  const live = isLive(a.id) && !ho;
  $('toFace').innerHTML = face(a);
  $('toName').textContent = `You're using ${a.name}'s computer`;
  $('toNote').textContent = ho
    ? ho.instruction
    : live
      ? `${a.name} is still working and may move things too.`
      : '';
  $('toActs').innerHTML =
    (live ? `<button class="btn" data-act="takeover-stop">Stop ${esc(a.name)}</button>` : '') +
    `<button class="btn pri" data-act="takeover-end">${ho ? "I'm done" : 'Hand back'}</button>`;
}
async function openTakeover(id = cur) {
  const a = byId(id);
  if (!a || a.room) return;
  TO.id = id;
  $('takeover').className = 'open';
  drawTakeover();
  const keepAwake = () => api('box-hold', { agentId: id }).catch(() => {});
  clearInterval(TO.awake);
  TO.awake = setInterval(keepAwake, 45_000);
  keepAwake();
  const body = $('toBody');
  body.innerHTML = `<div class="wake"><span>Waking up…</span></div>`;
  try {
    const st = await api('box', { agentId: id, wake: true });
    if (TO.id !== id) return;
    if (!st?.vncUrl) {
      body.innerHTML = `<div class="wake"><span>${esc(a.name)} works directly on your computer. Start Docker Desktop to give each Bot its own computer.</span></div>`;
      return;
    }
    body.innerHTML = `<iframe src="${esc(st.vncUrl)}" allow="clipboard-read; clipboard-write"></iframe>`;
    const f = body.querySelector('iframe');
    f.addEventListener('load', () => f.focus());
    f.focus();
  } catch (e) {
    body.innerHTML = `<div class="wake"><span>${esc(e.message)}</span></div>`;
  }
}
async function endTakeover() {
  const id = TO.id;
  const ho = S.handoffs[id];
  clearInterval(TO.awake);
  TO.id = null;
  $('takeover').className = '';
  setTimeout(() => {
    if (!TO.id) $('toBody').innerHTML = '';
  }, 200);
  if (ho) await api('handoff-end', { agentId: id, requestId: ho.requestId });
  if (sideMode === 'computer' && cur === id) {
    delete $('sideBody').dataset.for;
    openSide('computer');
  }
}
