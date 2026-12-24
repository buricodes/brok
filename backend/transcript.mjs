// Per-agent transcript: rows {seq, updatedSeq, entryId, kind, body(JSON)}.
// Rows are appended (new seq) or updated in place (same seq, new updatedSeq). Watchers get every change.
import { EventEmitter } from 'node:events';
import { db, save, now, rid } from './store.mjs';

export const GENERATION = 1;
const bus = new EventEmitter();
bus.setMaxListeners(0);
let globalSeq = Math.max(
  0,
  ...Object.values(db.transcripts)
    .flat()
    .map(r => r.updatedSeq ?? 0),
);
const rows = id => (db.transcripts[id] ??= []);

export function append(agentId, body) {
  const seq = ++globalSeq;
  const entry = { id: body.id ?? rid('e_'), timestampMs: now(), ...body };
  const row = { seq, updatedSeq: seq, entryId: entry.id, kind: entry.kind, body: entry };
  rows(agentId).push(row);
  save();
  bus.emit('rows', agentId, [row]);
  return row;
}
export function update(agentId, row, patch) {
  row.body = { ...row.body, ...patch };
  row.updatedSeq = ++globalSeq;
  save();
  bus.emit('rows', agentId, [row]);
  return row;
}
export function toWire(row) {
  return {
    seq: BigInt(row.seq),
    updatedSeq: BigInt(row.updatedSeq),
    entryId: row.entryId,
    entryKind: row.kind,
    body: Buffer.from(JSON.stringify({ ...row.body, seq: row.seq })),
  };
}
export function list(agentId, beforeSeq, limit) {
  const all = rows(agentId).filter(r => !beforeSeq || r.seq < beforeSeq);
  return all.slice(-Math.max(1, limit || 50));
}
export function since(agentId, afterUpdatedSeq) {
  return rows(agentId).filter(r => r.updatedSeq > afterUpdatedSeq);
}
export const find = (agentId, entryId) => rows(agentId).find(r => r.entryId === entryId) || null;
export const onRows = fn => {
  bus.on('rows', fn);
  return () => bus.off('rows', fn);
};

// live "agent is working" state per agent
const live = new Map();
export function setLive(agentId, running) {
  if (running) live.set(agentId, now());
  else live.delete(agentId);
  bus.emit('live', agentId, running);
}
export const isLive = id => live.has(id);
export const liveIds = () => [...live.keys()];
export const onLive = fn => {
  bus.on('live', fn);
  return () => bus.off('live', fn);
};
export const onRoster = fn => {
  bus.on('roster', fn);
  return () => bus.off('roster', fn);
};
export const emitRoster = (agentId, kind, agent) => bus.emit('roster', agentId, kind, agent);
export const onStateChanged = fn => {
  bus.on('state', fn);
  return () => bus.off('state', fn);
};
export const emitStateChanged = (agentId, families) => bus.emit('state', agentId, families);
