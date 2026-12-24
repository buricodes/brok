const lane = [];
let laneOn = false;
const wait = ms => new Promise(r => setTimeout(r, ms));
function laneReady(it) {
  if (busyRecording || state === 'listening') return false;
  if (window.meetKit.isLive() && it.polite && it.kind !== 'pop') return false;
  return !it.polite || !!D.mac || (!convo && !awaitingReply && state === 'idle' && !speakQueue.length);
}
function onLane(job, o = {}) {
  return new Promise(res => {
    const it = { job, res, polite: !!o.polite, kind: o.kind || '' };
    if (o.first)
      lane.splice(lane.findIndex(x => x.polite) < 0 ? lane.length : lane.findIndex(x => x.polite), 0, it);
    else lane.push(it);
    runLane();
  });
}
async function runLane() {
  if (laneOn) return;
  laneOn = true;
  while (lane.length) {
    const it = lane.find(laneReady);
    if (!it) {
      await wait(250);
      continue;
    }
    lane.splice(lane.indexOf(it), 1);
    try {
      await it.job();
    } catch {}
    it.res();
  }
  laneOn = false;
}

async function answerApproval(item, resolution, said) {
  setStatus('“' + said + '”');
  await resolveApproval(resolution, item);
  const mem = item.kind === 'memory';
  const line =
    resolution === 1
      ? mem
        ? 'Got it, I will remember that.'
        : 'Done, allowed.'
      : mem
        ? 'Okay, I will not keep that.'
        : 'Okay, denied.';
  const audio = prepSpeech(line);
  await onLane(
    async () => {
      alerting = true;
      setState('speaking');
      setStatus(line);
      await playSpeech(audio);
      alerting = false;
      setState('idle');
      setStatus('');
    },
    { first: true },
  );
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
    const rows = (j.entries || [])
      .map(e => {
        try {
          return JSON.parse(atob(e.body));
        } catch {
          return null;
        }
      })
      .filter(Boolean);
    rows.sort((a, b) => (a.seq || 0) - (b.seq || 0));
    if (!lastSeq && rows.length) lastSeq = rows[rows.length - 1].seq || 0;
    let streaming = false;
    if (
      state === 'thinking' &&
      !dictateMode &&
      !body.dataset.polish &&
      !busyRecording &&
      !speaking &&
      (rows.some(r => (r.seq || 0) > lastSeq && (r.kind === 'tool-call' || r.kind === 'notice')) ||
        Date.now() - thinkingSince > 90_000)
    ) {
      setState('idle');
      setStatus('');
    }
    for (const r of rows) {
      if ((r.seq || 0) <= lastSeq || r.kind !== 'message' || r.role !== 'assistant') continue;
      const text = r.content || '';
      const done = spokenUpTo.get(r.id) || 0;
      if (r.isStreaming) streaming = true;
      if (muted) {
        spokenUpTo.set(r.id, text.length);
        continue;
      }
      const end = r.isStreaming ? sentenceEnd(text, done) : text.length;
      if (end > done && text.slice(done, end).trim()) {
        enqueueSpeak(text.slice(done, end));
        if (awaitingReply) gotReply = true;
      }
      spokenUpTo.set(r.id, Math.max(done, end));
    }
    replyStreaming = streaming;
    if (!streaming) muted = false;
    if (!speaking && !busyRecording && speakQueue.length) drainSpeak();
    const open = rows.find(r => r.isStreaming && (r.seq || 0) > lastSeq);
    lastSeq = open
      ? Math.max(lastSeq, (open.seq || 1) - 1)
      : Math.max(lastSeq, rows.length ? rows[rows.length - 1].seq || 0 : 0);
    if (spokenUpTo.size > 60) for (const k of [...spokenUpTo.keys()].slice(0, 30)) spokenUpTo.delete(k);
    maybeListenAgain();
  } catch {}
  setTimeout(pollTranscript, convo || speaking || state === 'thinking' ? 300 : 1200);
}

function enqueueSpeak(text) {
  const spoken = cleanForSpeech(text);
  if (!spoken) return;
  speakQueue.push({ spoken, audio: prepSpeech(spoken) });
  if (!speaking && !busyRecording) drainSpeak();
}

let drainQueued = false;
function drainSpeak() {
  if (speaking || drainQueued) return;
  drainQueued = true;
  onLane(
    () => {
      drainQueued = false;
      return drainBody();
    },
    { first: true },
  );
}
async function drainBody() {
  if (speaking || !speakQueue.length) return;
  speaking = true;
  bargedIn = false;
  startBargeWatch();
  while (speakQueue.length && !bargedIn) {
    const item = speakQueue.shift();
    setState('speaking');
    setStatus(item.spoken.length > 150 ? item.spoken.slice(0, 150) + '…' : item.spoken);
    if (!bargedIn) await playSpeech(item.audio);
  }
  speaking = false;
  stopBargeWatch();
  if (bargedIn) {
    bargedIn = false;
    convo = true;
    holdMode = false;
    muted = true;
    dropSpeech();
    awaitingReply = false;
    gotReply = false;
    followUp = false;
    return startListening();
  }
  setState('idle');
  setStatus('Click to talk');
  maybeListenAgain();
}
