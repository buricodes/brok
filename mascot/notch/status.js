let thinkingSince = 0;
function setState(s) {
  if (s === 'thinking' && state !== 'thinking') thinkingSince = Date.now();
  if ((s === 'thinking' || s === 'listening') && s !== state && !dictateMode) warmSpeech();
  if ((s === 'listening') !== (state === 'listening'))
    window.mascot.setPointing(s === 'listening' && !dictateMode);
  state = s;
  body.dataset.state = s;
  if (s !== 'listening' && s !== 'speaking') setAmp(0);
  render();
}
const wordsOf = t =>
  String(t || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
function setStatus(t) {
  statusText = t || '';
  if (state !== 'thinking') liveWords = null;
  if (state === 'speaking') {
    speakWords = statusText.split(/\s+/).filter(Boolean);
    speakAt = -1;
  }
  render();
}
function setLiveStatus(text, partial = '') {
  liveWords = wordsOf(text);
  softFrom = liveWords.length - wordsOf(partial).length;
  changedFrom = null;
  render();
}
function showPolished(text, raw) {
  liveWords = wordsOf(text);
  softFrom = liveWords.length;
  changedFrom = new Set(wordsOf(normWords(raw)));
  render();
  changedFrom = null;
}
function refreshExpand() {
  render();
}
function renderPeek() {
  render();
}
