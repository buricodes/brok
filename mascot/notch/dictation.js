const NO_SPACES = /[\u3040-\u30ff\u3400-\u9fff\u0e00-\u0e7f][^\p{L}\p{N}]*$/u;
function setLanguage(name) {
  if ((D.language || '') === (name || '')) return;
  D.language = name || '';
  window.mascot.setLanguage(D.language);
}
async function askedForLanguage(said) {
  const r = await fetch(`${BASE}/brok/dictation-language`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ said, translating: TR.on }),
    signal: AbortSignal.timeout(1500),
  })
    .then(x => x.json())
    .catch(() => ({}));
  return r.switched ? r : null;
}
async function showLanguage(asked) {
  setLanguage(asked.language);
  if (asked.done && !asked.language && TR.on) window.mascot.setTranslate(false);
  liveWords = null;
  if (asked.done) body.dataset.done = '1';
  setState('thinking');
  setStatus(asked.message);
  await new Promise(r => setTimeout(r, asked.done ? 1600 : 2600));
  body.removeAttribute('data-done');
  setState('idle');
  setStatus('');
}

async function finishDictation(said) {
  const into = target;
  const live = usedLive;
  if (live) liveFlush();
  const typed = liveTyped;
  const pre = lead;
  const raw = live ? typed.slice(pre.length) : cleanDictation(said).trim();
  liveReset();
  if (!raw.trim()) {
    setState('idle');
    setStatus('');
    return;
  }
  const words = cleanDictation(said).trim() || raw;
  const asked = await askedForLanguage(words);
  if (asked) {
    clearTimeout(specTimer);
    spec = null;
    if (live) await window.mascot.replaceTyped(typed, '', into);
    return showLanguage(asked);
  }
  setState('thinking');
  body.dataset.polish = '1';
  setStatus('Polishing');
  const polished = await polishFor(words);
  body.removeAttribute('data-polish');
  const final = (polished ? polished.trim() : raw) + (NO_SPACES.test(polished || '') ? '' : ' ');
  const landed = live
    ? await window.mascot.replaceTyped(typed, pre + final, into)
    : window.mascot.insertText(pre + final) !== false;
  if (!landed) {
    liveWords = null;
    setStatus('You moved to another spot, so Brok copied it. Press ⌘V to paste');
    await new Promise(r => setTimeout(r, 2600));
    setState('idle');
    return setStatus('');
  }
  if (polished && polished.trim() !== raw.trim()) {
    body.dataset.done = '1';
    showPolished(polished, raw);
    await new Promise(r => setTimeout(r, 700));
    body.removeAttribute('data-done');
  }
  setState('idle');
  setStatus('');
}

async function finishCommand(said) {
  if (!said) {
    setState('idle');
    setStatus('');
    return;
  }
  setState('thinking');
  body.dataset.polish = '1';
  setStatus('Working on it');
  const out = await window.mascot.command(said).catch(() => null);
  body.removeAttribute('data-polish');
  if (out) body.dataset.done = '1';
  liveWords = null;
  setStatus(out ? 'Done' : 'Could not do that');
  await new Promise(r => setTimeout(r, out ? 700 : 1600));
  body.removeAttribute('data-done');
  setState('idle');
  setStatus('');
}
