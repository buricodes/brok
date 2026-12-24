const ANSWER_MS = 14_000;
let alertDone = null;
function dismissAlert() {
  stopAudio();
  if (alertDone) alertDone();
}
async function showAlert(a) {
  cue(a.kind === 'error' ? 'needs' : 'done');
  alerting = true;
  alertNow = a;
  render();
  let cut = false;
  const over = new Promise(r => {
    alertDone = () => {
      cut = true;
      r();
    };
  });
  if (a.kind === 'answer') await Promise.race([showLongEnough(), over]);
  else await Promise.race([sayAlert(a, () => cut), over]);
  alertDone = null;
  alerting = false;
  alertNow = null;
  setState('idle');
  setStatus('');
}
async function showLongEnough() {
  const end = Date.now() + ANSWER_MS;
  while (Date.now() < end || hovering) await new Promise(r => setTimeout(r, 250));
}
async function sayAlert(a, isCut) {
  const spoken = cleanForSpeech(`${a.botName} here. ${a.message}`).slice(0, 240);
  const audio = prepSpeech(spoken);
  if (!isCut()) await playSpeech(audio);
  else audio.then(s => s && s.abort());
  if (!isCut()) await new Promise(r => setTimeout(r, 4000));
}

async function pollAlerts() {
  try {
    const j = await fetch(`${BASE}/brok/alerts?after=${lastAlertTs}`).then(r => r.json());
    const list = j.alerts || [];
    unreadCount = Number(j.unread) || 0;
    if (list.length) {
      lastAlertTs = Math.max(lastAlertTs, ...list.map(a => a.ts));
      for (const a of list.slice(-3)) onLane(() => showAlert(a), { polite: true, kind: 'alert' });
      const extra = lane.filter(x => x.kind === 'alert');
      for (const x of extra.slice(0, Math.max(0, extra.length - 3))) {
        lane.splice(lane.indexOf(x), 1);
        x.res();
      }
    }
  } catch {}
  setTimeout(pollAlerts, 3000);
}

let macJob = 0;
let macStopped = false;
const macHeard = new Set();
function macSay(list) {
  for (const said of [].concat(list || [])) {
    if (!said || !said.id || macHeard.has(said.id)) continue;
    macHeard.add(said.id);
    if (macHeard.size > 60) macHeard.delete(macHeard.values().next().value);
    const late = macJob !== D.mac.id && Date.now() - D.mac.startedAt > 15000;
    let drawn = false;
    const draw = () => {
      if (!drawn && said.marks) {
        drawn = true;
        window.mascot.drawMarks(said.marks);
      }
    };
    if (late) {
      draw();
      continue;
    }
    const fallback = said.marks ? setTimeout(draw, 4000) : null;
    const audio = prepSpeech(said.text);
    onLane(
      async () => {
        clearTimeout(fallback);
        if (!D.mac) return audio.then(s => s && s.abort());
        draw();
        setState('speaking');
        setStatus(said.text);
        await playSpeech(audio);
        setState('idle');
        setStatus('');
      },
      { polite: true, kind: 'macsay' },
    );
  }
}

let popping = null;
function hushPop(id) {
  if (!popping || (id && popping !== id)) return;
  popping = null;
  stopAudio();
  attnUntil = 0;
  render();
}

function maybePop(item) {
  onLane(() => popNow(item), { polite: true, kind: 'pop' });
}
const firstPerson = t => /^\s*(i|i'm|i've|i'd|i'll|let me|can i|could i|may i)\b/i.test(t || '');
function assistantLine(it) {
  const who = it.botName || 'One of your Bots';
  const about = it.summary && !firstPerson(it.summary) ? ` ${it.summary}` : '';
  if (it.botId && it.botId === D.main)
    return it.kind === 'approval'
      ? 'I need your okay before I carry on, it is in the notch.'
      : `I need something from you.${about}`;
  if (it.kind === 'approval')
    return `Hey, ${who} needs your okay before it carries on. Have a look in the notch.`;
  if (it.kind === 'secret') return `Hey, ${who} needs a password or key from you.${about}`;
  if (it.kind === 'app') return `Hey, ${who} would like to use one of your apps.${about}`;
  if (it.kind === 'form') return `Hey, ${who} needs a few details from you.${about}`;
  return `Hey, ${who} has a question for you.${about}`;
}
async function popNow(item) {
  if (!pendingItems.some(p => p.id === item.id)) return;
  attnUntil = Date.now() + 9000;
  render();
  setTimeout(render, 9100);
  if (item.kind === 'memory' || window.meetKit.isLive()) return;
  const spoken = cleanForSpeech(item.said || assistantLine(item)).slice(0, 260);
  popping = item.id;
  cue('needs');
  const audio = prepSpeech(spoken);
  if (popping === item.id) await playSpeech(audio);
  else audio.then(s => s && s.abort());
  if (popping === item.id) popping = null;
}

function takePending(list) {
  pendingItems = list;
  if (popping && !list.some(p => p.id === popping)) hushPop();
  for (const it of list)
    if (!seenPending.has(it.id)) {
      seenPending.add(it.id);
      maybePop(it);
    }
  for (const id of [...seenPending]) if (!list.find(p => p.id === id)) seenPending.delete(id);
}
async function refreshPending() {
  try {
    const j = await fetch(`${BASE}/brok/notch`).then(r => r.json());
    setLanguage(j.language);
    D = j;
    if (!!D.mac !== glowWas) {
      glowWas = !!D.mac;
      window.mascot.glow?.(glowWas);
    }
    if (!D.mac || !D.mac.waiting) askedLater = false;
    if (D.mac && awaitingReply) {
      gotReply = false;
      waitForReply();
    }
    if (D.mac && D.mac.said) macSay(D.mac.said);
    if (D.mac && D.mac.id !== macJob) {
      cue('start');
      macStopped = false;
    }
    if (D.mac && D.mac.stopped) macStopped = true;
    if (!D.mac && macJob && !macStopped) cue('done');
    macJob = D.mac ? D.mac.id : 0;
    if (D.mac && D.mac.waiting)
      j.pending.sort((a, b) => (b.botId === D.mac.botId) - (a.botId === D.mac.botId));
    if (window.meetKit.take(j.meet)) cue(j.meet.mode === 'ask' ? 'needs' : 'done');
    window.MeetRec?.sync(window.meetKit.now(), 'notch', () => window.mascot.openCall());
    if (j.main) BROK = j.main;
    unreadCount = Number(j.unread) || 0;
    takePending(j.pending || []);
    dayTick();
  } catch {}
  render();
}
