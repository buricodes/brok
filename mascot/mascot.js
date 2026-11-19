const BASE = 'http://127.0.0.1:8799';
const BROK = 'bot_k8cbnb2pmwm4j5yi';
const RPC = (m) => `${BASE}/aiserver.v1.${m}`;

const body = document.body;
const notch = document.getElementById('notch');
const titleEl = document.getElementById('title');
const statusEl = document.getElementById('status');
const avatar = document.getElementById('av');

let state = 'idle';
let hovering = false;
let lastSeq = 0;
let busyRecording = false;
let mediaRecorder = null;
let audioCtx = null;
let speaking = false;
let holdMode = false;
let holdSafety = null;
let dictateMode = false;
const speakQueue = [];

function setState(s) { state = s; body.dataset.state = s; refreshExpand(); }
function setStatus(t) { statusEl.textContent = t || ''; }
function refreshExpand() {
  body.dataset.expanded = state === 'listening' ? '1' : '0';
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
  const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
  if (inside !== overPanel) {
    overPanel = inside;
    window.mascot.setInteractive(inside);
  }
});
notch.addEventListener('click', () => {
  if (speaking) return;
  holdMode = false;
  if (state === 'listening') stopListening();
  else if (!busyRecording) startListening();
});

async function startListening() {
  if (busyRecording) return;
  busyRecording = true;
  setState('listening');
  setStatus(dictateMode ? 'Dictating…' : 'Listening…');
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
  catch { busyRecording = false; setState('idle'); setStatus('Mic blocked in System Settings'); return; }

  const chunks = [];
  mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
  mediaRecorder.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  mediaRecorder.onstop = async () => {
    stream.getTracks().forEach((t) => t.stop());
    const blob = new Blob(chunks, { type: 'audio/webm' });
    busyRecording = false;
    if (blob.size < 1200) { setState('idle'); setStatus('Click me or ⌃⌘B'); return; }
    await transcribeAndSend(blob);
  };
  mediaRecorder.start();
  if (holdMode) { clearTimeout(holdSafety); holdSafety = setTimeout(stopListening, 30000); }
  else watchSilence(stream);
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
    if (peak > 10) { heard = true; quietSince = 0; }
    else if (heard) { if (!quietSince) quietSince = now; if (now - quietSince > 1400) return stopListening(); }
    if (now - startedAt > 15000) return stopListening();
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

function stopListening() { if (mediaRecorder && mediaRecorder.state === 'recording') mediaRecorder.stop(); }

async function transcribeAndSend(blob) {
  const wasDictation = dictateMode;
  dictateMode = false;
  setState('thinking');
  setStatus(wasDictation ? 'Typing…' : 'Got it…');
  try {
    const b64 = bufToB64(await blob.arrayBuffer());
    const { text } = await post('AiService/TranscribeAudio', { audio: b64, mimeType: 'audio/webm', language: 'en' });
    const said = (text || '').trim();
    if (!said) { setState('idle'); setStatus('Click me or ⌃⌘B'); return; }
    if (wasDictation) { window.mascot.insertText(said + ' '); setState('idle'); setStatus(''); return; }
    setStatus('“' + said + '”');
    await post('GrokBotService/SendGrokBotUserMessage', { agentId: BROK, text: '[voice] ' + said, messageId: 'm_' + Date.now(), sentAtMs: Date.now() });
    setState('thinking');
    setStatus('Thinking…');
  } catch { setState('idle'); setStatus(wasDictation ? 'Dictation failed' : 'Could not hear that'); }
}

async function pollTranscript() {
  try {
    const j = await post('GrokBotService/ListGrokBotTranscriptEntries', { agentId: BROK, limit: 12 });
    const rows = (j.entries || []).map((e) => { try { return JSON.parse(atob(e.body)); } catch { return null; } }).filter(Boolean);
    rows.sort((a, b) => (a.seq || 0) - (b.seq || 0));
    if (!lastSeq && rows.length) lastSeq = rows[rows.length - 1].seq || 0;
    for (const r of rows) {
      if ((r.seq || 0) <= lastSeq) continue;
      lastSeq = r.seq;
      if (r.kind === 'message' && r.role === 'assistant' && r.content && r.content.trim()) enqueueSpeak(r.content);
    }
  } catch {}
  setTimeout(pollTranscript, 1200);
}

function enqueueSpeak(text) { speakQueue.push(text); if (!speaking) drainSpeak(); }

async function drainSpeak() {
  if (speaking) return;
  speaking = true;
  while (speakQueue.length) {
    const spoken = cleanForSpeech(speakQueue.shift());
    if (!spoken) continue;
    setState('speaking');
    setStatus(spoken.length > 150 ? spoken.slice(0, 150) + '…' : spoken);
    try {
      const { audio, mimeType } = await post('AiService/TextToSpeech', { text: spoken });
      if (audio) await playAudio(audio, mimeType || 'audio/mpeg');
    } catch {}
  }
  speaking = false;
  setState('idle');
  setStatus('Click me or ⌃⌘B');
}

function playAudio(b64, mime) {
  return new Promise((resolve) => {
    const a = new Audio(`data:${mime};base64,${b64}`);
    a.onended = resolve; a.onerror = resolve;
    a.play().catch(resolve);
  });
}

async function loadAvatar() {
  try {
    const j = await post('GrokBotService/ListGrokBotAgents', {});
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
window.mascot.onPttStop(() => { clearTimeout(holdSafety); if (state === 'listening') stopListening(); });
window.mascot.onDictateStart(() => { if (!speaking && !busyRecording) { dictateMode = true; holdMode = true; startListening(); } });
window.mascot.onDictateStop(() => { clearTimeout(holdSafety); if (state === 'listening') stopListening(); });
window.mascot.onDictateToggle(() => {
  if (speaking) return;
  if (state === 'listening') stopListening();
  else if (!busyRecording) { dictateMode = true; holdMode = false; startListening(); }
});

setState('idle');
setStatus('Hold ⌃⌘ or click');
loadAvatar();
pollTranscript();
