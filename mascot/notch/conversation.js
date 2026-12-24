function endConvo(cut) {
  convo = false;
  followUp = false;
  awaitingReply = false;
  gotReply = false;
  clearTimeout(replyTimer);
  if (!cut) return;
  muted = true;
  dropSpeech();
  stopAudio();
  if (state === 'listening') {
    discardNext = true;
    stopListening();
  } else if (!speaking) {
    setState('idle');
    setStatus('Click to talk');
  }
}

function maybeListenAgain() {
  if (D.mac || brokBusy()) return;
  if (
    !convo ||
    !awaitingReply ||
    !gotReply ||
    speaking ||
    busyRecording ||
    replyStreaming ||
    speakQueue.length ||
    state === 'listening'
  )
    return;
  awaitingReply = false;
  gotReply = false;
  clearTimeout(replyTimer);
  followUp = true;
  startListening();
}

let silence = 0;
let releases = 0;
async function hush() {
  muted = true;
  dropSpeech();
  stopAudio();
  for (let i = 0; i < 30 && (speaking || state === 'speaking'); i++) await wait(10);
}
async function cutInThen(start) {
  const held = releases;
  if (convo && speaking) {
    convo = false;
    followUp = false;
    awaitingReply = false;
    gotReply = false;
    clearTimeout(replyTimer);
  }
  if (speaking || state === 'speaking') await hush();
  if (held === releases) start();
}
function stopAudio() {
  silence++;
  if (curAudio) {
    try {
      curAudio.stop();
    } catch {}
  }
}

async function startBargeWatch() {
  const token = {};
  barge = token;
  try {
    const stream = await openMic({ noiseSuppression: false, autoGainControl: false });
    if (barge !== token) {
      stream.getTracks().forEach(t => t.stop());
      return;
    }
    const ctx = new AudioContext();
    const an = ctx.createAnalyser();
    an.fftSize = 1024;
    ctx.createMediaStreamSource(stream).connect(an);
    const data = new Float32Array(an.fftSize);
    let loudSince = 0;
    let base = 0.02;
    const floor = window.BrokEars?.elsewhere() ? 0.06 : 0.03;
    const warmUntil = Date.now() + 500;
    const timer = setInterval(() => {
      an.getFloatTimeDomainData(data);
      let peak = 0;
      for (let i = 0; i < data.length; i++) {
        const a = Math.abs(data[i]);
        if (a > peak) peak = a;
      }
      const now = Date.now();
      const limit = Math.max(floor, base * 3);
      if (now < warmUntil) {
        base = Math.max(base, base * 0.7 + peak * 0.3);
        return;
      }
      if (peak > limit) {
        loudSince = loudSince || now;
        if (now - loudSince > 250) {
          window.mascot.log('barge in');
          bargedIn = true;
          stopAudio();
        }
      } else {
        loudSince = 0;
        base = base * 0.9 + peak * 0.1;
      }
    }, 40);
    token.stop = () => {
      clearInterval(timer);
      stream.getTracks().forEach(t => t.stop());
      ctx.close().catch(() => {});
    };
  } catch {}
}
function stopBargeWatch() {
  const b = barge;
  barge = null;
  if (b && b.stop) b.stop();
}

async function resolveApproval(resolution, item = curItem) {
  if (!decisive(item)) return;
  hushPop(item.id);
  const [route, payload] =
    item.kind === 'memory'
      ? ['memory', { id: item.id, keep: resolution === 1 }]
      : ['approve', { requestId: item.requestId, resolution }];
  try {
    await fetch(`${BASE}/brok/${route}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload),
    });
  } catch {}
  pendingItems = pendingItems.filter(p => p.id !== item.id);
  seenPending.delete(item.id);
  attnUntil = 0;
  render();
  refreshPending();
}
