function f32ToPcm(samples) {
  const pcm = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]));
    pcm[i] = s < 0 ? s * 0x8000 : s * 0x7fff;
  }
  return pcm.buffer;
}

// Live dictation: stream the transcript into the focused app and let it self-correct in place. We keep
// what we have already typed and, on each update, backspace only the changed tail and type the new one.
let liveTyped = '';
let liveTarget = null;
let liveTimer = null;
let usedLive = false;
let commandMode = false;
let lead = '';
let relaxed = false;
let target = 0;
let finishing = false;
let queuedStart = null;
const relax = text =>
  String(text || '')
    .replace(/\p{Lu}[\p{L}\p{N}'’]*/gu, w => (/^\p{Lu}{2,}|\p{Ll}\p{Lu}/u.test(w) ? w : w.toLowerCase()))
    .replace(/(^|[^.])\.$/, '$1');
const look = t => (dictateMode && !commandMode && relaxed ? relax(t) : t);
const normWords = t =>
  String(t || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s']/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
let spec = null;
let specTimer = null;
function speculate(text) {
  clearTimeout(specTimer);
  specTimer = setTimeout(() => {
    const t = cleanDictation(text).trim();
    if (!t || t.split(/\s+/).length <= 3 || (spec && spec.key === normWords(t))) return;
    spec = { key: normWords(t), p: window.mascot.polish(t).catch(() => null) };
  }, 350);
}
function polishFor(raw) {
  clearTimeout(specTimer);
  const s = spec;
  spec = null;
  if (s && s.key === normWords(raw)) return s.p;
  return window.mascot.polish(raw).catch(() => null);
}
function liveReset() {
  liveTyped = '';
  liveTarget = null;
  usedLive = false;
  if (liveTimer) {
    clearTimeout(liveTimer);
    liveTimer = null;
  }
}
function cleanDictation(t) {
  return String(t || '')
    .replace(/\s+/g, ' ')
    .replace(/\s+([,.!?;:])/g, '$1')
    .trimStart();
}
function liveInsert(target) {
  usedLive = true;
  liveTarget = lead + look(cleanDictation(target));
  if (!liveTimer) liveTimer = setTimeout(liveFlush, 30);
}
function liveFlush() {
  liveTimer = null;
  if (liveTarget === null) return;
  const target = liveTarget;
  liveTarget = null;
  if (target === liveTyped) return;
  let p = 0;
  const max = Math.min(liveTyped.length, target.length);
  while (p < max && liveTyped[p] === target[p]) p++;
  window.mascot.liveType(liveTyped.length - p, target.slice(p));
  liveTyped = target;
}
