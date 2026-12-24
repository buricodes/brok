const BASE = 'http://127.0.0.1:8799';
let BROK = '';
const RPC = m => `${BASE}/rpc/${m}`;

const body = document.body;
const notch = document.getElementById('notch');
const shell = document.getElementById('shell');
const content = document.getElementById('content');

let state = 'idle';
let hovering = false;
let tourUntil = 0;
let tourTimer = 0;
let lastSeq = 0;
const SPEECH_PEAK = 0.012;
const END_SILENCE_MS = 2000;
const QUICK_END_MS = 750;
const MAX_TURN_MS = 120_000;
const NOTHING_HEARD_MS = 8000;
const HELD_LONG_MS = 2500;
const FAULT_MS = 9000;
const TRAILING =
  /\b(and|or|but|so|then|because|um|uh|er|like|to|the|a|an|of|with|for|my|your|is|it's)[.?!]?$/i;
const finishedSentence = words => {
  const t = words.join(' ').trim();
  return t.split(/\s+/).length >= 3 && /[.?!]$/.test(t) && !TRAILING.test(t);
};
let convo = false;
let followUp = false;
let discardNext = false;
let awaitingReply = false;
let gotReply = false;
let replyStreaming = false;
let curAudio = null;
let barge = null;
let bargedIn = false;
let replyTimer = null;
let muted = false;
const spokenUpTo = new Map();
const EXIT_PHRASE =
  /^(that'?s all|that is all|that'?s it|bye|goodbye|bye bye|stop|i'?m done|we'?re done|nothing else|no thanks|thanks,? that'?s (all|it))[.!? ]*$/i;
let busyRecording = false;
let mediaRecorder = null;
let audioCtx = null;

let soundsOn = true;
let cueCtx = null;
let lastCue = {};
window.mascot.onSounds(on => {
  soundsOn = on;
});
const NOTE = n => 440 * 2 ** ((n - 69) / 12);
const CUES = {
  listen: [
    [79, 0, 0.07],
    [86, 0.075, 0.11],
  ],
  needs: [
    [88, 0, 0.06],
    [88, 0.13, 0.09],
  ],
  done: [
    [84, 0, 0.09],
    [88, 0.09, 0.09],
    [91, 0.18, 0.22],
  ],
  start: [
    [67, 0, 0.1],
    [74, 0.1, 0.16],
  ],
  card: [[93, 0, 0.08]],
};
function cue(name) {
  const notes = CUES[name];
  if (
    !soundsOn ||
    !notes ||
    (window.meetKit.isLive() && name !== 'listen') ||
    state === 'listening' ||
    dictateMode ||
    Date.now() - (lastCue[name] || 0) < 1500
  )
    return;
  lastCue[name] = Date.now();
  try {
    cueCtx = cueCtx || new AudioContext();
    window.BrokEars?.aim(cueCtx);
    const t0 = cueCtx.currentTime + 0.02;
    const out = cueCtx.createGain();
    out.gain.value = 0.05;
    out.connect(cueCtx.destination);
    for (const [midi, at, len] of notes) {
      for (const [type, mult, level] of [
        ['sine', 1, 1],
        ['triangle', 2, 0.18],
      ]) {
        const o = cueCtx.createOscillator();
        const g = cueCtx.createGain();
        const t = t0 + at;
        o.type = type;
        o.frequency.value = NOTE(midi) * mult;
        g.gain.setValueAtTime(0, t);
        g.gain.linearRampToValueAtTime(level, t + 0.008);
        g.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.12);
        o.connect(g);
        g.connect(out);
        o.start(t);
        o.stop(t + len + 0.15);
      }
    }
  } catch {}
}
window.mascot.onCue(cue);
window.mascot.onTour?.(on => {
  clearTimeout(tourTimer);
  tourUntil = on ? Date.now() + 12000 : 0;
  document.body.dataset.tour = on ? '1' : '0';
  if (on)
    tourTimer = setTimeout(() => {
      tourUntil = 0;
      document.body.dataset.tour = '0';
      render();
    }, 12050);
  render();
});
let speaking = false;
let unreadCount = 0;
let holdMode = false;
let holdSafety = null;
let stopWanted = false;
let dictateMode = false;
let streamer = null;
let alerting = false;
let lastAlertTs = Date.now();
let pendingItems = [];
let curItem = null;
let attnUntil = 0;
let nudgeShow = null;
let weekOpen = false;
let WK = null;
let daySum = null;
let daySumFor = '';
let dayEndClosed = '';
const nudgeSeen = new Set();
let pendingAnswer = null;
const seenPending = new Set();
const speakQueue = [];
const decisive = item => item && (item.kind === 'approval' || item.kind === 'memory');

let D = {
  main: '',
  bots: [],
  working: [],
  ready: [],
  pending: [],
  plan: {},
  next: null,
  unread: 0,
  now: Date.now(),
};
let statusText = '';
let liveWords = null;
let softFrom = 0;
let changedFrom = null;
let speakWords = [];
let speakAt = -1;
let botView = null;
let flash = null;
let alertNow = null;
let hoverTimer = null;
let lastSide = '00';
let slideTimer = null;
let lastView = '';
let lastHtml = '';
let freshTimer = null;
