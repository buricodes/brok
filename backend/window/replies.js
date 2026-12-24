const QUOTES = 6;
function addQuote(who, words, max = 600) {
  const flat = String(words || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!flat) return false;
  const text = flat.length > max ? flat.slice(0, max - 3).trimEnd() + '…' : flat;
  const had = pending.filter(p => p.quote);
  if (!had.some(p => p.quote.text === text)) {
    if (had.length >= QUOTES) {
      toast(`${QUOTES} quotes is the most for one message`);
      return false;
    }
    pending.splice(had.length ? pending.indexOf(had.at(-1)) + 1 : 0, 0, { quote: { who, text } });
  }
  drawChips();
  renderComposer();
  $('input').focus();
  return true;
}
const quoteMsg = id => addQuote(quoteWho.get(id) || 'Brok', sayText.get(id), 280);
function splitQuote(content) {
  const lines = String(content || '').split('\n');
  let n = 0;
  while (n < lines.length && /^>( |$)/.test(lines[n])) n++;
  const quotes = lines
    .slice(0, n)
    .map(l => l.slice(2))
    .join('\n')
    .split(/\n{2,}/)
    .map(q => q.replace(/\n/g, ' ').trim())
    .filter(Boolean);
  if (!quotes.length) return null;
  return { quotes, rest: lines.slice(n).join('\n').replace(/^\n+/, '') };
}
function setReadButton(id, on) {
  const btn = document.querySelector(`[data-read="${CSS.escape(id)}"]`);
  if (!btn) return;
  btn.parentElement.classList.toggle('on', on);
  btn.setAttribute('aria-label', on ? 'Stop reading' : 'Read aloud');
  btn.innerHTML = `${on ? ICON.stop : ICON.speak}<span>${on ? 'Stop reading' : 'Read aloud'}</span>`;
}
function stopReading() {
  if (!reading) return;
  const { id, h } = reading;
  reading = null;
  h.stop();
  setReadButton(id, false);
}
function readAloud(id) {
  const was = reading?.id;
  stopReading();
  if (was === id || !window.BrokSpeaker) return;
  const s = window.BrokSpeaker.prepare(sayText.get(id) || '');
  const h = window.BrokSpeaker.play(s);
  reading = { id, h };
  setReadButton(id, true);
  h.ended.then(() => {
    if (reading?.h === h) {
      reading = null;
      setReadButton(id, false);
      if (s.failed) toast('Read aloud needs a Deepgram key in Settings, Brain');
    }
  });
}
