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
let streamer = null;
let alerting = false;
let lastAlertTs = Date.now();
const speakQueue = [];

function setState(s) { state = s; body.dataset.state = s; body.removeAttribute('data-live'); refreshExpand(); }
function setStatus(t) { statusEl.textContent = t || ''; }
function refreshExpand() {
  body.dataset.expanded = (state === 'listening' || state === 'speaking' || alerting) ? '1' : '0';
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

function f32ToB64(samples) {
  const pcm = new Int16Array(samples.length);
  for (let i = 0; i < samples.length; i++) { const s = Math.max(-1, Math.min(1, samples[i])); pcm[i] = s < 0 ? s * 0x8000 : s * 0x7fff; }
  return bufToB64(pcm.buffer);
}

async function startListening() {
  if (busyRecording) return;
  busyRecording = true;
  setState('listening');
  setStatus(dictateMode ? 'Dictating…' : 'Listening…');
  let stream;
  try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
  catch { busyRecording = false; setState('idle'); setStatus('Mic blocked in System Settings'); return; }

  const token = await fetch(`${BASE}/brok/stt-token`).then((r) => r.json()).then((j) => j.token).catch(() => '');
  if (token) streamer = startStream(stream, token);
  else startBatch(stream);
}

function startStream(stream, token) {
  const ctx = new AudioContext({ sampleRate: 16000 });
  const src = ctx.createMediaStreamSource(stream);
  const proc = ctx.createScriptProcessor(4096, 1, 1);
  const committed = [], queued = [];
  let socket = null, failed = false, settle = null, heard = false, quietSince = 0;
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
    if (!holdMode) {
      let peak = 0; for (let i = 0; i < buf.length; i++) { const a = Math.abs(buf[i]); if (a > peak) peak = a; }
      const now = Date.now();
      if (peak > 0.02) { heard = true; quietSince = 0; }
      else if (heard) { if (!quietSince) quietSince = now; if (now - quietSince > 1400) stopListening(); }
      if (now - startedAt > 15000) stopListening();
    }
  };
  src.connect(proc); proc.connect(ctx.destination);
  socket = new WebSocket(url);
  socket.onopen = () => queued.splice(0).forEach((m) => socket.send(m));
  socket.onerror = () => { failed = true; settle && settle(); };
  socket.onmessage = (ev) => {
    let m; try { m = JSON.parse(ev.data); } catch { failed = true; return settle && settle(); }
    if (m.error || (m.message_type || '').endsWith('error')) { failed = true; return settle && settle(); }
    if (m.message_type === 'partial_transcript' && m.text) { body.dataset.live = '1'; setStatus(m.text.length > 64 ? '…' + m.text.slice(-64) : m.text); return; }
    if (m.message_type === 'committed_transcript') { if (m.text) committed.push(m.text); settle && settle(); }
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
    if (blob.size < 1200) { setState('idle'); setStatus('Click me or ⌃⌘B'); return; }
    setState('thinking'); setStatus(dictateMode ? 'Typing…' : 'Got it…');
    let said = '';
    try { const b64 = bufToB64(await blob.arrayBuffer()); const { text } = await post('AiService/TranscribeAudio', { audio: b64, mimeType: 'audio/webm', language: 'en' }); said = (text || '').trim(); } catch {}
    routeText(said);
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

function routeText(said) {
  const wasDictation = dictateMode;
  dictateMode = false;
  if (!said) { setState('idle'); setStatus('Click me or ⌃⌘B'); return; }
  if (wasDictation) { window.mascot.insertText(said + ' '); setState('idle'); setStatus(''); return; }
  setStatus('“' + said + '”');
  post('GrokBotService/SendGrokBotUserMessage', { agentId: BROK, text: '[voice] ' + said, messageId: 'm_' + Date.now(), sentAtMs: Date.now() }).catch(() => {});
  setState('thinking'); setStatus('Thinking…');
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

async function showAlert(a) {
  alerting = true;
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
    if (list.length) {
      lastAlertTs = Math.max(lastAlertTs, ...list.map((a) => a.ts));
      if (state === 'idle' && !speaking && !busyRecording && !alerting) await showAlert(list[list.length - 1]);
    }
  } catch {}
  setTimeout(pollAlerts, 3000);
}

setState('idle');
setStatus('Hold ⌃⌘ or click');
loadAvatar();
pollTranscript();
pollAlerts();
