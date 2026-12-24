window.mascot.onPttToggle(() => {
  if (speaking) return;
  if (state === 'listening') stopListening();
  else if (!busyRecording) startListening();
});
window.mascot.onTalk(() =>
  D.mac && !D.mac.stopped && !convo && state !== 'listening' ? stopMac() : startTalk(),
);
function sendTyped(text, shown) {
  if (!text) return;
  if (convo) endConvo(true);
  setStatus('“' + (shown || text) + '”');
  post('BotService/SendUserMessage', {
    agentId: BROK,
    text,
    messageId: 'm_' + Date.now(),
    sentAtMs: Date.now(),
  }).catch(() => {});
  setState('thinking');
  setStatus('Thinking…');
}
window.mascot.onTyped(sendTyped);
let readingOut = false;
window.mascot.onReadOut(text => {
  if (!text.trim()) return;
  if (readingOut) stopReadingOut();
  const audio = prepSpeech(cleanForSpeech(text, 8000));
  onLane(
    async () => {
      readingOut = true;
      alerting = true;
      setState('speaking');
      setStatus('Reading aloud. Click to stop.');
      await playSpeech(audio);
      readingOut = false;
      alerting = false;
      setState('idle');
      setStatus('');
    },
    { first: true },
  );
});
function stopReadingOut() {
  readingOut = false;
  stopAudio();
}
window.mascot.onPttStart(() =>
  cutInThen(() => {
    if (!busyRecording && !finishing) {
      holdMode = true;
      startListening();
    }
  }),
);
window.mascot.onPttStop(endHold);
function startDictation(o) {
  if (busyRecording) return;
  if (finishing) {
    queuedStart = o;
    return;
  }
  dictateMode = true;
  commandMode = false;
  lead = o.lead || '';
  relaxed = !!o.relaxed;
  target = o.target || 0;
  holdMode = true;
  startListening();
}
window.mascot.onDictateStart(o => cutInThen(() => startDictation(o)));
window.mascot.onCommandStart(() =>
  cutInThen(() => {
    if (!busyRecording && !finishing) {
      dictateMode = true;
      commandMode = true;
      lead = '';
      holdMode = true;
      startListening();
    }
  }),
);
window.mascot.onDictateStop(() => {
  queuedStart = null;
  endHold();
});
window.mascot.onDictateToggle(() => {
  if (speaking) return;
  if (state === 'listening') stopListening();
  else if (!busyRecording && !finishing) {
    dictateMode = true;
    commandMode = false;
    lead = '';
    target = 0;
    holdMode = false;
    startListening();
  }
});
