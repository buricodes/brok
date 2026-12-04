const BASE = 'http://127.0.0.1:8799';
const BROK = 'bot_k8cbnb2pmwm4j5yi';
const RPC = (m) => `${BASE}/rpc/${m}`;

const body = document.body;
const notch = document.getElementById('notch');
const titleEl = document.getElementById('title');
const statusEl = document.getElementById('status');
const avatar = document.getElementById('av');

const titleDefault = titleEl.textContent;
let state = 'idle';
let hovering = false;
let lastSeq = 0;
const SPEECH_PEAK = 0.012, END_SILENCE_MS = 2000, MAX_TURN_MS = 120_000;
let convo = false, followUp = false, discardNext = false, awaitingReply = false, gotReply = false, replyStreaming = false;
let curAudio = null, barge = null, bargedIn = false, replyTimer = null, muted = false;
const spokenUpTo = new Map();
const EXIT_PHRASE = /^(that'?s all|that is all|that'?s it|bye|goodbye|bye bye|stop|i'?m done|we'?re done|nothing else|no thanks|thanks,? that'?s (all|it))[.!? ]*$/i;
let busyRecording = false;
let mediaRecorder = null;
let audioCtx = null;
let speaking = false;
let unreadCount = 0;
let holdMode = false;
let holdSafety = null, stopWanted = false;
let dictateMode = false;
let streamer = null;
let alerting = false;
let lastAlertTs = Date.now();
let lastAlertMsg = '';
let pendingItems = [];
let curItem = null;
let attnUntil = 0;
let peekIdx = 0;
let pendingAnswer = null;
const seenPending = new Set();
const speakQueue = [];
const decisive = (item) => item && (item.kind === 'approval' || item.kind === 'memory');
const allowBtn = document.getElementById('allow'), denyBtn = document.getElementById('deny');

function setState(s) { state = s; body.dataset.state = s; body.removeAttribute('data-live'); if (s !== 'listening' && s !== 'speaking') setAmp(0); refreshExpand(); renderPeek(); }
let shownWords = [];
function setStatus(t) { statusEl.textContent = t || ''; shownWords = []; }
function setLiveStatus(text) {
  const words = String(text).trim().split(/\s+/).filter(Boolean);
  let same = 0;
  while (same < words.length && same < shownWords.length && words[same] === shownWords[same]) same++;
  const from = Math.max(0, words.length - 12);
  statusEl.textContent = '';
  for (let i = from; i < words.length; i++) {
    const span = document.createElement('span');
    span.textContent = words[i] + ' ';
    if (i >= same) span.className = 'w-new';
    statusEl.appendChild(span);
  }
  shownWords = words;
}
function refreshExpand() {
  const peeking = hovering || Date.now() < attnUntil;
  body.dataset.expanded = (state === 'listening' || state === 'speaking' || alerting || peeking) ? '1' : '0';
  body.dataset.pending = pendingItems.length ? '1' : '0';
}
function renderPeek() {
  if (state === 'listening' || state === 'speaking' || alerting) return;
  const peeking = hovering || Date.now() < attnUntil;
  if (!peeking) { body.dataset.mode = ''; curItem = null; titleEl.textContent = titleDefault; return; }
  const n = pendingItems.length;
  const item = n ? pendingItems[peekIdx % n] : null;
  curItem = item;
  const tag = n > 1 ? ` (${(peekIdx % n) + 1}/${n})` : '';
  if (decisive(item)) {
    const mem = item.kind === 'memory';
    body.dataset.mode = 'approval';
    allowBtn.textContent = mem ? 'Keep' : 'Allow';
    denyBtn.textContent = mem ? 'Discard' : 'Deny';
    titleEl.textContent = mem ? `${item.botName} wants to remember${tag}` : `${item.botName} needs your OK${tag}`;
    setStatus(item.summary || 'Approve this action?');
  } else if (item) {
    body.dataset.mode = 'prompt';
    const what = item.kind === 'secret' ? 'needs a secret' : item.kind === 'form' ? 'needs some details' : 'has a question';
    titleEl.textContent = `${item.botName} ${what}${tag}`;
    setStatus(item.summary || '');
  } else {
    body.dataset.mode = '';
    titleEl.textContent = titleDefault;
    setStatus(unreadCount ? `${unreadCount} new in your inbox. Click and ask “what did I miss?”` : lastAlertMsg || 'All good. Click to talk, hold ⌥ to dictate.');
  }
}

async function post(method, payloadObj) {
  const r = await fetch(RPC(method), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payloadObj) });
  return r.json();
}

function bufToB64(buf) {
  const bytes = new Uint8Array(buf);
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
function cleanForSpeech(t) {
  return String(t || '')
    .replace(/```[\s\S]*?```/g, ' ').replace(/`([^`]*)`/g, '$1')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[*_#>]/g, '')
    .replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2190}-\u{21FF}\u{2B00}-\u{2BFF}\u{FE00}-\u{FE0F}\u{200D}\u{2300}-\u{23FF}]/gu, '')
    .replace(/^\s*[-•]\s*/gm, '').replace(/\s+/g, ' ').trim().slice(0, 800);
}

let overPanel = false;
document.addEventListener('mousemove', (e) => {
  const r = notch.getBoundingClientRect();
  const M = 4;
  const over = e.clientX >= r.left - M && e.clientX <= r.right + M && e.clientY <= r.bottom + M;
  if (over !== hovering) { hovering = over; refreshExpand(); renderPeek(); }
  if (over !== overPanel) { overPanel = over; window.mascot.setInteractive(over); }
});
notch.addEventListener('click', () => {
  holdMode = false;
  if (convo) return endConvo(true);
  if (speaking) return;
  if (state === 'listening') stopListening();
  else if (!busyRecording) { convo = true; followUp = false; startListening(); }
});

function endConvo(cut) {
  convo = false; followUp = false; awaitingReply = false; gotReply = false;
  clearTimeout(replyTimer);
  if (!cut) return;
  muted = true;
  speakQueue.length = 0;
  stopAudio();
  if (state === 'listening') { discardNext = true; stopListening(); }
  else if (!speaking) { setState('idle'); setStatus('Click to talk'); }
}

function maybeListenAgain() {
  if (!convo || !awaitingReply || !gotReply || speaking || busyRecording || replyStreaming || speakQueue.length || state === 'listening') return;
  awaitingReply = false; gotReply = false; clearTimeout(replyTimer);
  followUp = true;
  startListening();
}

function stopAudio() { if (curAudio) { try { curAudio.pause(); } catch {} curAudio.onended && curAudio.onended(); } }

async function startBargeWatch() {
  const token = {}; barge = token;
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } });
    if (barge !== token) { stream.getTracks().forEach((t) => t.stop()); return; }
    const ctx = new AudioContext(), an = ctx.createAnalyser();
    an.fftSize = 1024;
    ctx.createMediaStreamSource(stream).connect(an);
    const data = new Float32Array(an.fftSize);
    let loudSince = 0, base = 0.02;
    const warmUntil = Date.now() + 500;
    const timer = setInterval(() => {
      an.getFloatTimeDomainData(data);
      let peak = 0; for (let i = 0; i < data.length; i++) { const a = Math.abs(data[i]); if (a > peak) peak = a; }
      const now = Date.now(), limit = Math.max(0.03, base * 3);
      if (now < warmUntil) { base = Math.max(base, base * 0.7 + peak * 0.3); return; }
      if (peak > limit) { loudSince = loudSince || now; if (now - loudSince > 250) { window.mascot.log('barge in'); bargedIn = true; stopAudio(); } }
      else { loudSince = 0; base = base * 0.9 + peak * 0.1; }
    }, 40);
    token.stop = () => { clearInterval(timer); stream.getTracks().forEach((t) => t.stop()); ctx.close().catch(() => {}); };
  } catch {}
}
function stopBargeWatch() { const b = barge; barge = null; if (b && b.stop) b.stop(); }

async function resolveApproval(resolution, item = curItem) {
  if (!decisive(item)) return;
  hushPop(item.id);
  const [route, payload] = item.kind === 'memory' ? ['memory', { id: item.id, keep: resolution === 1 }] : ['approve', { requestId: item.requestId, resolution }];
  try { await fetch(`${BASE}/brok/${route}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) }); } catch {}
  pendingItems = pendingItems.filter((p) => p.id !== item.id);
  seenPending.delete(item.id);
  attnUntil = 0; peekIdx = 0;
  refreshExpand(); renderPeek();
  refreshPending();
}
allowBtn.addEventListener('click', (e) => { e.stopPropagation(); resolveApproval(1); });
denyBtn.addEventListener('click', (e) => { e.stopPropagation(); resolveApproval(2); });
document.getElementById('open').addEventListener('click', (e) => { e.stopPropagation(); window.mascot.openApp(); attnUntil = 0; refreshExpand(); renderPeek(); });

function f32ToB64(samples) {
  const pcm = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i++) { const s = Math.max(-1, Math.min(1, samples[i])); pcm[i] = s < 0 ? s * 0x8000 : s * 0x7fff; }
  return bufToB64(pcm.buffer);
}

// Live dictation: stream the transcript into the focused app and let it self-correct in place. We keep
// what we have already typed and, on each update, backspace only the changed tail and type the new one.
let liveTyped = '', liveTarget = null, liveTimer = null, usedLive = false, commandMode = false, lead = '';
const normWords = (t) => String(t || '').toLowerCase().replace(/[^\p{L}\p{N}\s']/gu, ' ').replace(/\s+/g, ' ').trim();
let spec = null, specTimer = null;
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
  const s = spec; spec = null;
  if (s && s.key === normWords(raw)) return s.p;
  return window.mascot.polish(raw).catch(() => null);
}
function liveReset() { liveTyped = ''; liveTarget = null; usedLive = false; if (liveTimer) { clearTimeout(liveTimer); liveTimer = null; } }
function cleanDictation(t) { return String(t || '').replace(/\s+/g, ' ').replace(/\s+([,.!?;:])/g, '$1').trimStart(); }
function liveInsert(target) { usedLive = true; liveTarget = lead + cleanDictation(target); if (!liveTimer) liveTimer = setTimeout(liveFlush, 30); }
function liveFlush() {
  liveTimer = null;
  if (liveTarget === null) return;
  const target = liveTarget; liveTarget = null;
  if (target === liveTyped) return;
  let p = 0; const max = Math.min(liveTyped.length, target.length);
  while (p < max && liveTyped[p] === target[p]) p++;
  window.mascot.liveType(liveTyped.length - p, target.slice(p));
  liveTyped = target;
}

let spareToken = null;
function fetchToken() { return fetch(`${BASE}/brok/stt-token`).then((r) => r.json()).then((j) => j.token || '').catch(() => ''); }
function primeToken() { spareToken = { at: Date.now(), p: fetchToken() }; }
function takeToken() {
  const t = spareToken && Date.now() - spareToken.at < 8 * 60000 ? spareToken.p : fetchToken();
  primeToken();
  return t;
}
primeToken();
setInterval(primeToken, 8 * 60000);

async function startListening() {
  if (busyRecording) return;
  busyRecording = true; stopWanted = false;
  if (holdMode) { clearTimeout(holdSafety); holdSafety = setTimeout(endHold, 180_000); }
  if (dictateMode) { liveReset(); spec = null; }
  const cand = decisive(curItem) ? curItem : pendingItems.find((p) => p.kind === 'approval');
  pendingAnswer = !dictateMode && cand ? cand : null;
  setState('listening');
  setStatus(commandMode ? 'Say what to do…' : dictateMode ? 'Dictating…' : 'Listening…');
  const tokenP = takeToken();
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
  catch { busyRecording = false; stopWanted = false; dictateMode = false; commandMode = false; setState('idle'); setStatus('Mic blocked in System Settings'); return; }

  const token = await tokenP;
  if (token) streamer = startStream(stream, token);
  else startBatch(stream);
  if (stopWanted) { stopWanted = false; stopListening(); }
}

function endHold() {
  clearTimeout(holdSafety);
  if (!busyRecording || !holdMode) return;
  if (streamer || (mediaRecorder && mediaRecorder.state === 'recording')) stopListening();
  else stopWanted = true;
}

function startStream(stream, token) {
  const ctx = new AudioContext({ sampleRate: 16000 });
  const src = ctx.createMediaStreamSource(stream);
  const proc = ctx.createScriptProcessor(1024, 1, 1);
  const committed = [], queued = [];
  let socket = null, failed = false, settle = null, heard = false, lastVoiceAt = 0, lastWordsAt = 0, lastPartial = "";
  const startedAt = Date.now();
  const url = `wss://api.elevenlabs.io/v1/speech-to-text/realtime?model_id=scribe_v2_realtime&audio_format=pcm_16000&commit_strategy=manual&language_code=en&token=${encodeURIComponent(token)}`;
  const send = (samples, commit) => {
    const msg = JSON.stringify({ message_type: 'input_audio_chunk', audio_base_64: f32ToB64(samples), sample_rate: 16000, commit: !!commit });
    if (socket && socket.readyState === 1) socket.send(msg); else queued.push(msg);
  };
  proc.onaudioprocess = (e) => {
    if (failed) return;
    const buf = e.inputBuffer.getChannelData(0);
    send(new Float32Array(buf));
    let peak = 0; for (let i = 0; i < buf.length; i++) { const a = Math.abs(buf[i]); if (a > peak) peak = a; }
    setAmp(Math.min(1, peak * 3.2));
    if (!holdMode) {
      const now = Date.now();
      if (peak > SPEECH_PEAK) { heard = true; lastVoiceAt = now; }
      else if (heard && now - Math.max(lastVoiceAt, lastWordsAt) > END_SILENCE_MS) stopListening();
      if (!heard && followUp && now - startedAt > 7000) { discardNext = true; endConvo(false); stopListening(); }
      if (now - startedAt > MAX_TURN_MS) stopListening();
    }
  };
  src.connect(proc); proc.connect(ctx.destination);
  socket = new WebSocket(url);
  socket.onopen = () => queued.splice(0).forEach((m) => socket.send(m));
  socket.onerror = () => { failed = true; settle && settle(); };
  socket.onmessage = (ev) => {
    let m; try { m = JSON.parse(ev.data); } catch { failed = true; return settle && settle(); }
    if (m.error || (m.message_type || '').endsWith('error')) { failed = true; return settle && settle(); }
    if (m.message_type === 'partial_transcript' && m.text) { if (m.text !== lastPartial) { lastPartial = m.text; lastWordsAt = Date.now(); heard = true; } body.dataset.live = '1'; setLiveStatus(committed.concat(m.text).join(' ')); if (dictateMode && !commandMode) { const all = committed.join(' ') + (committed.length ? ' ' : '') + m.text; liveInsert(all); speculate(all); } return; }
    if (m.message_type === 'committed_transcript') { if (m.text) committed.push(m.text); if (dictateMode && !commandMode) liveInsert(committed.join(' ')); settle && settle(); }
  };
  return {
    async finish() {
      proc.onaudioprocess = null;
      send(new Float32Array(1600), true);
      await new Promise((res) => { settle = res; setTimeout(res, 2500); });
      try { proc.disconnect(); src.disconnect(); ctx.close(); stream.getTracks().forEach((t) => t.stop()); socket.close(); } catch {}
      return failed ? null : committed.join(' ').replace(/\s+/g, ' ').trim();
    },
  };
}

function startBatch(stream) {
  const chunks = [];
  mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
  mediaRecorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  mediaRecorder.onstop = async () => {
    stream.getTracks().forEach((t) => t.stop());
    const blob = new Blob(chunks, { type: 'audio/webm' });
    busyRecording = false;
    if (blob.size < 1200) { setState('idle'); setStatus('Click to talk'); return; }
    setState('thinking'); setStatus(dictateMode ? 'Typing…' : 'Got it…');
    let said = '';
    try { const b64 = bufToB64(await blob.arrayBuffer()); const { text } = await post('AiService/TranscribeAudio', { audio: b64, mimeType: 'audio/webm', language: 'en' }); said = (text || '').trim(); } catch {}
    routeText(said);
  };
  mediaRecorder.start();
  if (!holdMode) watchSilence(stream);
}

function watchSilence(stream) {
  audioCtx = audioCtx || new AudioContext();
  const src = audioCtx.createMediaStreamSource(stream);
  const an = audioCtx.createAnalyser();
  an.fftSize = 1024;
  src.connect(an);
  const data = new Uint8Array(an.fftSize);
  const startedAt = Date.now();
  let quietSince = 0, heard = false;
  const tick = () => {
    if (!busyRecording || !mediaRecorder || mediaRecorder.state !== 'recording') return;
    an.getByteTimeDomainData(data);
    let peak = 0;
    for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i] - 128));
    const now = Date.now();
    if (peak > 8) { heard = true; quietSince = 0; }
    else if (heard) { if (!quietSince) quietSince = now; if (now - quietSince > END_SILENCE_MS) return stopListening(); }
    if (!heard && followUp && now - startedAt > 7000) { discardNext = true; endConvo(false); return stopListening(); }
    if (now - startedAt > MAX_TURN_MS) return stopListening();
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

async function stopListening() {
  if (streamer) {
    const s = streamer; streamer = null;
    setState('thinking'); setStatus(dictateMode ? 'Typing…' : 'Got it…');
    const text = await s.finish();
    busyRecording = false;
    routeText((text || '').trim());
  } else if (mediaRecorder && mediaRecorder.state === 'recording') {
    mediaRecorder.stop();
  }
}

async function finishDictation(said) {
  const live = usedLive;
  if (live) liveFlush();
  const typed = liveTyped, pre = lead;
  const raw = live ? typed.slice(pre.length) : cleanDictation(said).trim();
  liveReset();
  if (!raw.trim()) { setState('idle'); setStatus(''); return; }
  setState('thinking'); body.dataset.polish = '1'; setStatus('Polishing');
  const polished = await polishFor(raw);
  body.removeAttribute('data-polish');
  const final = (polished ? polished.trim() : raw) + ' ';
  if (live) window.mascot.replaceTyped(typed, pre + final); else window.mascot.insertText(pre + final);
  if (polished && polished.trim() !== raw.trim()) { body.dataset.done = '1'; setStatus('Polished ✓'); await new Promise((r) => setTimeout(r, 700)); body.removeAttribute('data-done'); }
  setState('idle'); setStatus('');
}

async function finishCommand(said) {
  if (!said) { setState('idle'); setStatus(''); return; }
  setState('thinking'); body.dataset.polish = '1'; setStatus('Working on it');
  const out = await window.mascot.command(said).catch(() => null);
  body.removeAttribute('data-polish');
  if (out) body.dataset.done = '1';
  setStatus(out ? 'Done ✓' : 'Could not do that');
  await new Promise((r) => setTimeout(r, out ? 700 : 1600));
  body.removeAttribute('data-done');
  setState('idle'); setStatus('');
}

function routeText(said) {
  const wasDictation = dictateMode, wasCommand = commandMode;
  commandMode = false;
  const answerFor = pendingAnswer; pendingAnswer = null;
  dictateMode = false;
  if (wasDictation) return wasCommand ? finishCommand(said) : finishDictation(said);
  followUp = false;
  if (discardNext || !said || (convo && EXIT_PHRASE.test(said))) {
    discardNext = false;
    endConvo(false);
    setState('idle'); setStatus('Click to talk');
    return;
  }
  if (answerFor) {
    const yes = /\b(yes|yeah|yep|yup|sure|go ahead|allow|approve|approved|do it|okay|ok|fine|confirm|please do|sounds good|affirmative)\b/i.test(said);
    const no = /\b(no|nope|nah|don'?t|do not|deny|denied|stop|cancel|never|reject|hold on)\b/i.test(said);
    if (yes || no) return answerApproval(answerFor, yes ? 1 : 2, said);
  }
  setStatus('“' + said + '”');
  post('BotService/SendUserMessage', { agentId: BROK, text: '[voice] ' + said, messageId: 'm_' + Date.now(), sentAtMs: Date.now() }).catch(() => {});
  if (convo) { awaitingReply = true; gotReply = false; clearTimeout(replyTimer); replyTimer = setTimeout(() => { if (awaitingReply) endConvo(false); }, 45000); }
  setState('thinking'); setStatus('Thinking…');
}

async function answerApproval(item, resolution, said) {
  setStatus('“' + said + '”');
  await resolveApproval(resolution, item);
  const mem = item.kind === 'memory';
  const line = resolution === 1 ? (mem ? 'Got it, I will remember that.' : 'Done, allowed.') : (mem ? 'Okay, I will not keep that.' : 'Okay, denied.');
  alerting = true; setState('speaking'); setStatus(line);
  try { const { audio, mimeType } = await post('AiService/TextToSpeech', { text: line }); if (audio) await playAudio(audio, mimeType || 'audio/mpeg'); } catch {}
  alerting = false; setState('idle'); setStatus('');
}

function sentenceEnd(text, from) {
  let end = from;
  const re = /[.!?…]["')\]]?\s/g;
  re.lastIndex = from;
  for (let m = re.exec(text); m; m = re.exec(text)) end = m.index + m[0].length;
  return end - from >= 20 ? end : from;
}

async function pollTranscript() {
  try {
    const j = await post('BotService/ListTranscriptEntries', { agentId: BROK, limit: 12 });
    const rows = (j.entries || []).map((e) => { try { return JSON.parse(atob(e.body)); } catch { return null; } }).filter(Boolean);
    rows.sort((a, b) => (a.seq || 0) - (b.seq || 0));
    if (!lastSeq && rows.length) lastSeq = rows[rows.length - 1].seq || 0;
    let streaming = false;
    for (const r of rows) {
      if ((r.seq || 0) <= lastSeq || r.kind !== 'message' || r.role !== 'assistant') continue;
      const text = r.content || '', done = spokenUpTo.get(r.id) || 0;
      if (r.isStreaming) streaming = true;
      if (muted) { spokenUpTo.set(r.id, text.length); continue; }
      const end = r.isStreaming ? sentenceEnd(text, done) : text.length;
      if (end > done && text.slice(done, end).trim()) { enqueueSpeak(text.slice(done, end)); if (awaitingReply) gotReply = true; }
      spokenUpTo.set(r.id, Math.max(done, end));
    }
    replyStreaming = streaming;
    if (!streaming) muted = false;
    if (!speaking && !busyRecording && speakQueue.length) drainSpeak();
    const open = rows.find((r) => r.isStreaming && (r.seq || 0) > lastSeq);
    lastSeq = open ? Math.max(lastSeq, (open.seq || 1) - 1) : Math.max(lastSeq, rows.length ? rows[rows.length - 1].seq || 0 : 0);
    if (spokenUpTo.size > 60) for (const k of [...spokenUpTo.keys()].slice(0, 30)) spokenUpTo.delete(k);
    maybeListenAgain();
  } catch {}
  setTimeout(pollTranscript, convo || speaking || state === 'thinking' ? 300 : 1200);
}

function enqueueSpeak(text) {
  const spoken = cleanForSpeech(text);
  if (!spoken) return;
  speakQueue.push({ spoken, audio: post('AiService/TextToSpeech', { text: spoken }).catch(() => ({})) });
  if (!speaking && !busyRecording) drainSpeak();
}

async function drainSpeak() {
  if (speaking) return;
  speaking = true;
  bargedIn = false;
  if (convo) startBargeWatch();
  while (speakQueue.length && !bargedIn) {
    const item = speakQueue.shift();
    setState('speaking');
    setStatus(item.spoken.length > 150 ? item.spoken.slice(0, 150) + '…' : item.spoken);
    const { audio, mimeType } = await item.audio;
    if (audio && !bargedIn) await playAudio(audio, mimeType || 'audio/mpeg');
  }
  speaking = false;
  stopBargeWatch();
  if (bargedIn && convo) {
    bargedIn = false; muted = true; speakQueue.length = 0; awaitingReply = false; gotReply = false;
    followUp = false;
    return startListening();
  }
  setState('idle');
  setStatus('Click to talk');
  maybeListenAgain();
}

let viz = null;
function ensureViz() {
  if (!viz) { const ctx = new AudioContext(); const analyser = ctx.createAnalyser(); analyser.fftSize = 256; viz = { ctx, analyser, data: new Uint8Array(analyser.frequencyBinCount) }; }
  return viz;
}
function setAmp(v) { document.documentElement.style.setProperty('--amp', (v || 0).toFixed(3)); }
function playAudio(b64, mime) {
  return new Promise((resolve) => {
    const a = new Audio(`data:${mime};base64,${b64}`);
    curAudio = a;
    let raf = 0, node = null, finished = false;
    const done = () => { if (finished) return; finished = true; if (curAudio === a) curAudio = null; cancelAnimationFrame(raf); setAmp(0); try { node && node.disconnect(); } catch {} resolve(); };
    a.onended = done; a.onerror = done;
    try {
      const v = ensureViz();
      if (v.ctx.state !== 'running') v.ctx.resume().catch(() => {});
      if (v.ctx.state === 'running') {
        node = v.ctx.createMediaElementSource(a);
        node.connect(v.analyser); v.analyser.connect(v.ctx.destination);
        const tick = () => { v.analyser.getByteFrequencyData(v.data); let s = 0; for (let i = 0; i < v.data.length; i++) s += v.data[i]; setAmp(Math.min(1, (s / v.data.length) / 85)); raf = requestAnimationFrame(tick); };
        tick();
      }
    } catch {}
    a.play().catch(done);
  });
}

async function loadAvatar() {
  try {
    const j = await post('BotService/ListAgents', {});
    const b = (j.agents || []).find((a) => a.id === BROK || a.name === 'Brok');
    const url = b && (b.avatarUrl || b.avatarDataUrl);
    if (url) { avatar.classList.add('img'); avatar.style.backgroundImage = `url("${url}")`; }
  } catch {}
}

window.mascot.onPttToggle(() => {
  if (speaking) return;
  if (state === 'listening') stopListening();
  else if (!busyRecording) startListening();
});
window.mascot.onPttStart(() => { if (!speaking && !busyRecording) { holdMode = true; startListening(); } });
window.mascot.onPttStop(endHold);
window.mascot.onDictateStart((o) => { if (!speaking && !busyRecording) { dictateMode = true; commandMode = false; lead = o.lead || ''; holdMode = true; startListening(); } });
window.mascot.onCommandStart(() => { if (!speaking && !busyRecording) { dictateMode = true; commandMode = true; lead = ''; holdMode = true; startListening(); } });
window.mascot.onDictateStop(endHold);
window.mascot.onDictateToggle(() => {
  if (speaking) return;
  if (state === 'listening') stopListening();
  else if (!busyRecording) { dictateMode = true; commandMode = false; lead = ''; holdMode = false; startListening(); }
});

async function showAlert(a) {
  alerting = true;
  lastAlertMsg = `${a.botName}: ${a.message}`;
  setState('speaking');
  const msg = a.message.length > 110 ? a.message.slice(0, 110) + '…' : a.message;
  setStatus(`${a.botName}: ${msg}`);
  const spoken = cleanForSpeech(`${a.botName} here. ${a.message}`).slice(0, 240);
  try { const { audio, mimeType } = await post('AiService/TextToSpeech', { text: spoken }); if (audio) await playAudio(audio, mimeType || 'audio/mpeg'); } catch {}
  await new Promise((r) => setTimeout(r, 2500));
  alerting = false;
  setState('idle');
  setStatus('');
}

async function pollAlerts() {
  try {
    const j = await fetch(`${BASE}/brok/alerts?after=${lastAlertTs}`).then((r) => r.json());
    const list = j.alerts || [];
    unreadCount = Number(j.unread) || 0; body.dataset.unread = unreadCount ? '1' : '0';
    if (list.length) {
      lastAlertTs = Math.max(lastAlertTs, ...list.map((a) => a.ts));
      if (state === 'idle' && !speaking && !busyRecording && !alerting) await showAlert(list[list.length - 1]);
    }
  } catch {}
  setTimeout(pollAlerts, 3000);
}

let popping = null;
function hushPop(id) {
  if (!popping || (id && popping !== id)) return;
  popping = null;
  stopAudio();
  attnUntil = 0; refreshExpand(); renderPeek();
}

async function maybePop(item) {
  if (state !== 'idle' || speaking || busyRecording || alerting) return;
  attnUntil = Date.now() + 9000;
  refreshExpand(); renderPeek();
  if (item.kind === 'memory') { setTimeout(() => { refreshExpand(); renderPeek(); }, 9000); return; }
  const line = item.kind === 'approval' ? `wants your OK to ${item.summary}`
    : item.kind === 'secret' ? `needs a secret. ${item.summary}`
    : item.kind === 'form' ? `needs some details. ${item.summary}`
    : `has a question. ${item.summary}`;
  const spoken = cleanForSpeech(`${item.botName} ${line}`).slice(0, 220);
  popping = item.id;
  try { const { audio, mimeType } = await post('AiService/TextToSpeech', { text: spoken }); if (audio && popping === item.id) await playAudio(audio, mimeType || 'audio/mpeg'); } catch {}
  if (popping === item.id) popping = null;
  setTimeout(() => { refreshExpand(); renderPeek(); }, 9000);
}

async function refreshPending() {
  try {
    const j = await fetch(`${BASE}/brok/pending`).then((r) => r.json());
    const list = j.pending || [];
    pendingItems = list;
    if (popping && !list.some((p) => p.id === popping)) hushPop();
    for (const it of list) if (!seenPending.has(it.id)) { seenPending.add(it.id); maybePop(it); }
    for (const id of [...seenPending]) if (!list.find((p) => p.id === id)) seenPending.delete(id);
  } catch {}
  if (peekIdx >= pendingItems.length) peekIdx = 0;
  refreshExpand(); renderPeek();
}
function pendingLoop() { refreshPending().finally(() => setTimeout(pendingLoop, 2500)); }
setInterval(() => {
  if (pendingItems.length > 1 && body.dataset.expanded === '1' && state !== 'listening' && state !== 'speaking' && !alerting) { peekIdx++; renderPeek(); }
}, 3500);

setState('idle');
setStatus('Click to talk · hold ⌥ to dictate');
loadAvatar();
pollTranscript();
pollAlerts();
pendingLoop();
window.mascot.onTopOffset((px) => document.documentElement.style.setProperty('--top-offset', `${px}px`));
