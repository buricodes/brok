const openMic = extra =>
  window.BrokEars
    ? window.BrokEars.mic(extra)
    : navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, ...extra } });
const FAULTS = {
  blocked: ['Your Mac is not letting Brok listen', 'Open Settings to switch the microphone on.', 'voice'],
  none: ['No microphone is connected', 'Plug one in, or choose one in Settings.', 'voice'],
  busy: [
    'The microphone could not be opened',
    'Another app may be using it. You can choose another one in Settings.',
    'voice',
  ],
  key: ['Brok cannot write down what you say', 'It needs a Deepgram key. Add one in Settings.', 'keys'],
  service: [
    'Brok heard you, but could not write it down',
    'Check your internet, or run the voice test in Settings.',
    'voice',
  ],
};
async function voiceFault([title, message, fault]) {
  if (convo) endConvo(false);
  setState('idle');
  setStatus('');
  if (alertNow) return;
  cue('needs');
  const mine = (alertNow = { title, message, fault });
  render();
  await new Promise(r => {
    alertDone = r;
    setTimeout(r, FAULT_MS);
  });
  if (alertNow === mine) {
    alertNow = null;
    alertDone = null;
    render();
  }
}
const nothingHeard = name => [
  'Brok heard nothing',
  `Is ${name} the right microphone? Check it in Settings.`,
  'voice',
];
function stopForFault(fault) {
  busyRecording = false;
  stopWanted = false;
  dictateMode = false;
  commandMode = false;
  discardNext = false;
  pendingAnswer = null;
  followUp = false;
  voiceFault(fault);
}

function voiceStatus() {
  return fetch(`${BASE}/brok/stt-token`)
    .then(r => r.json())
    .catch(() => ({}));
}

async function startListening() {
  if (busyRecording || finishing) return;
  if (alertNow && alertNow.fault) {
    alertNow = null;
    if (alertDone) alertDone();
  }
  if (!dictateMode) hushPop();
  busyRecording = true;
  stopWanted = false;
  if (holdMode) {
    clearTimeout(holdSafety);
    holdSafety = setTimeout(endHold, 180_000);
  }
  if (dictateMode) {
    liveReset();
    spec = null;
  }
  const cand = decisive(curItem) ? curItem : pendingItems.find(p => p.kind === 'approval');
  pendingAnswer = !dictateMode && cand ? cand : null;
  if (!dictateMode)
    fetch(`${BASE}/brok/mac/warm`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{}',
    }).catch(() => {});
  setState('listening');
  setStatus(commandMode ? 'Say what to do…' : dictateMode ? 'Dictating…' : 'Listening…');
  const statusP = voiceStatus();
  let stream;
  try {
    stream = await openMic();
  } catch (e) {
    return stopForFault(FAULTS[e.code] || FAULTS.busy);
  }

  const { live, able } = await statusP;
  if (able === false) {
    stream.getTracks().forEach(t => t.stop());
    return stopForFault(FAULTS.key);
  }
  if (live) streamer = startStream(stream);
  else startBatch(stream);
  if (stopWanted) {
    stopWanted = false;
    stopListening();
  }
}

function endHold() {
  releases++;
  clearTimeout(holdSafety);
  if (!busyRecording || !holdMode) return;
  if (streamer || (mediaRecorder && mediaRecorder.state === 'recording')) stopListening();
  else stopWanted = true;
}

function keepClip(stream) {
  const parts = [];
  const tape = new MediaRecorder(stream, { mimeType: 'audio/webm' });
  tape.ondataavailable = e => {
    if (e.data.size) parts.push(e.data);
  };
  tape.start();
  return () =>
    new Promise(res => {
      tape.onstop = () => res(new Blob(parts, { type: 'audio/webm' }));
      if (tape.state === 'inactive') tape.onstop();
      else tape.stop();
    });
}
async function writeDown(blob) {
  const { text } = await post('AiService/TranscribeAudio', {
    audio: bufToB64(await blob.arrayBuffer()),
    mimeType: 'audio/webm',
    language: 'en',
  });
  if (typeof text !== 'string') throw new Error('Could not write that down');
  return (text || '').trim();
}

function startStream(stream) {
  const endClip = keepClip(stream);
  const ctx = new AudioContext({ sampleRate: 16000 });
  const src = ctx.createMediaStreamSource(stream);
  const proc = ctx.createScriptProcessor(1024, 1, 1);
  const committed = [];
  const queued = [];
  let socket = null;
  let failed = false;
  let settle = null;
  let heard = false;
  let lastVoiceAt = 0;
  let lastWordsAt = 0;
  let lastPartial = '';
  let partialOpen = false;
  const startedAt = Date.now();
  const url = `${BASE.replace(/^http/, 'ws')}/brok/stt-live`;
  const sendRaw = msg => {
    if (socket && socket.readyState === 1) socket.send(msg);
    else queued.push(msg);
  };
  const send = samples => sendRaw(f32ToPcm(samples));
  proc.onaudioprocess = e => {
    const buf = e.inputBuffer.getChannelData(0);
    if (!failed) send(new Float32Array(buf));
    let peak = 0;
    for (let i = 0; i < buf.length; i++) {
      const a = Math.abs(buf[i]);
      if (a > peak) peak = a;
    }
    setAmp(Math.min(1, peak * 3.2));
    if (holdMode) {
      if (peak > SPEECH_PEAK) heard = true;
    } else {
      const now = Date.now();
      if (peak > SPEECH_PEAK) {
        heard = true;
        lastVoiceAt = now;
      } else if (heard && now - Math.max(lastVoiceAt, lastWordsAt) > END_SILENCE_MS) stopListening();
      else if (
        heard &&
        !dictateMode &&
        !partialOpen &&
        now - Math.max(lastVoiceAt, lastWordsAt) > QUICK_END_MS &&
        finishedSentence(committed)
      )
        stopListening();
      if (!heard && followUp && now - startedAt > 7000) {
        discardNext = true;
        endConvo(false);
        stopListening();
      }
      if (!heard && !followUp && now - startedAt > NOTHING_HEARD_MS) stopListening();
      if (now - startedAt > MAX_TURN_MS) stopListening();
    }
  };
  src.connect(proc);
  proc.connect(ctx.destination);
  socket = new WebSocket(url);
  socket.onopen = () => queued.splice(0).forEach(m => socket.send(m));
  socket.onerror = () => {
    failed = true;
    settle && settle();
  };
  socket.onclose = () => {
    failed = true;
    settle && settle();
  };
  socket.onmessage = ev => {
    let m;
    try {
      m = JSON.parse(ev.data);
    } catch {
      failed = true;
      return settle && settle();
    }
    if (m.type === 'Error') {
      failed = true;
      return settle && settle();
    }
    if (m.type !== 'Results') return;
    const text =
      (m.channel &&
        m.channel.alternatives &&
        m.channel.alternatives[0] &&
        m.channel.alternatives[0].transcript) ||
      '';
    if (!m.is_final && text) {
      partialOpen = true;
      if (text !== lastPartial) {
        lastPartial = text;
        lastWordsAt = Date.now();
        heard = true;
      }
      body.dataset.live = '1';
      setLiveStatus(look(committed.concat(text).join(' ')), text);
      if (dictateMode && !commandMode) {
        const all = committed.join(' ') + (committed.length ? ' ' : '') + text;
        liveInsert(all);
        speculate(all);
      }
      return;
    }
    if (m.is_final) {
      partialOpen = false;
      if (text) {
        committed.push(text);
        lastWordsAt = Date.now();
        heard = true;
      }
      if (committed.length) setLiveStatus(look(committed.join(' ')));
      if (dictateMode && !commandMode) liveInsert(committed.join(' '));
      if (m.from_finalize) settle && settle();
    }
  };
  return {
    async finish() {
      proc.onaudioprocess = null;
      const clip = endClip();
      const lasted = Date.now() - startedAt;
      if (!failed) {
        send(new Float32Array(8000));
        sendRaw(JSON.stringify({ type: 'Finalize' }));
        await new Promise(res => {
          settle = res;
          setTimeout(res, 2500);
        });
      }
      const broke = failed;
      const tape = await clip;
      try {
        proc.disconnect();
        src.disconnect();
        ctx.close();
        stream.getTracks().forEach(t => t.stop());
        socket.close();
      } catch {}
      const live = committed.join(' ').replace(/\s+/g, ' ').trim();
      if (!heard)
        return {
          text: live,
          fault:
            lasted > HELD_LONG_MS && !followUp ? nothingHeard(stream.brokName || 'your microphone') : null,
        };
      if (!broke) return { text: live };
      try {
        return { text: (await writeDown(tape)) || live };
      } catch {
        return { text: live, fault: live ? null : FAULTS.service };
      }
    },
  };
}

function startBatch(stream) {
  const chunks = [];
  mediaRecorder = new MediaRecorder(stream, { mimeType: 'audio/webm' });
  mediaRecorder.ondataavailable = e => {
    if (e.data.size) chunks.push(e.data);
  };
  mediaRecorder.onstop = async () => {
    stream.getTracks().forEach(t => t.stop());
    const blob = new Blob(chunks, { type: 'audio/webm' });
    busyRecording = false;
    if (blob.size < 1200) {
      setState('idle');
      setStatus('Click to talk');
      return;
    }
    setState('thinking');
    setStatus(dictateMode ? 'Typing…' : 'Got it…');
    let said = '';
    try {
      said = await writeDown(blob);
    } catch {
      if (!discardNext) return stopForFault(FAULTS.service);
    }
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
  let quietSince = 0;
  let heard = false;
  const tick = () => {
    if (!busyRecording || !mediaRecorder || mediaRecorder.state !== 'recording') return;
    an.getByteTimeDomainData(data);
    let peak = 0;
    for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i] - 128));
    const now = Date.now();
    if (peak > 8) {
      heard = true;
      quietSince = 0;
    } else if (heard) {
      if (!quietSince) quietSince = now;
      if (now - quietSince > END_SILENCE_MS) return stopListening();
    }
    if (!heard && followUp && now - startedAt > 7000) {
      discardNext = true;
      endConvo(false);
      return stopListening();
    }
    if (now - startedAt > MAX_TURN_MS) return stopListening();
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

async function stopListening() {
  if (streamer) {
    const s = streamer;
    streamer = null;
    setState('thinking');
    setStatus(dictateMode ? 'Typing…' : 'Got it…');
    const { text, fault } = await s.finish();
    if (fault && !text && !discardNext) {
      clearTimeout(specTimer);
      liveReset();
      return stopForFault(fault);
    }
    busyRecording = false;
    routeText((text || '').trim());
  } else if (mediaRecorder && mediaRecorder.state === 'recording') {
    mediaRecorder.stop();
  }
}
