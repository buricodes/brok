import { db, save, now, rid } from './store.mjs';
import * as Transcript from './transcript.mjs';
import * as Brain from './brain.mjs';

const same = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
const refresh = () => {
  for (const id of Object.keys(db.agents)) Transcript.emitStateChanged(id, ['memories']);
};

export const confirmed = () => db.memories.filter(m => m.status !== 'proposed');

export function propose(agentId, fact, userAsked = false) {
  const text = String(fact || '').trim();
  if (!text) return 'Nothing to remember.';
  Brain.pulse(agentId, 'hub:you');
  const dup = db.memories.find(m => same(m.text, text));
  if (dup)
    return dup.status === 'proposed' ? 'Already suggested, waiting for the user.' : 'Already remembered.';
  if ((db.memoryRejects ??= []).some(r => same(r, text)))
    return 'The user already chose not to remember this. Do not suggest it again.';
  if (userAsked) {
    db.memories.push({ id: rid('mem_'), text, agentId, createdAt: now() });
    save();
    refresh();
    return 'Remembered.';
  }
  db.memories.push({ id: rid('mem_'), text, agentId, createdAt: now(), status: 'proposed' });
  save();
  return 'Suggested to the user. It becomes a memory once they keep it. Carry on, no need to wait or mention it.';
}

export function resolve(id, keep) {
  const m = db.memories.find(x => x.id === id && x.status === 'proposed');
  if (!m) return false;
  if (keep) {
    delete m.status;
    m.createdAt = now();
  } else {
    db.memories = db.memories.filter(x => x !== m);
    (db.memoryRejects ??= []).push(m.text);
  }
  save();
  refresh();
  return true;
}

export function forget(id) {
  const n = db.memories.length;
  db.memories = db.memories.filter(m => m.id !== id);
  if (db.memories.length === n) return false;
  save();
  refresh();
  return true;
}

export const pendingItems = () =>
  db.memories
    .filter(m => m.status === 'proposed')
    .map(m => ({
      id: m.id,
      kind: 'memory',
      botName: db.agents[m.agentId]?.name || 'Brok',
      botId: m.agentId,
      summary: m.text,
      ts: m.createdAt,
    }));
