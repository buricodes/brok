import { EventEmitter } from 'node:events';
import { db, save, now, rid } from './store.ts';
import type { Row, RowBody } from '../types/data.ts';

type Listener<Given extends unknown[]> = (...given: Given) => void;
export type NewBody = Omit<RowBody, 'id' | 'timestampMs'> & { id?: string; kind: string };

export const GENERATION = 1;
const USUAL_ROWS = 50;
const bus = new EventEmitter();
bus.setMaxListeners(0);
let lastSeq = Math.max(
  0,
  ...Object.values(db.transcripts)
    .flat()
    .map(row => row.updatedSeq ?? 0),
);
const rows = (id: string) => (db.transcripts[id] ??= []);

export function append(agentId: string, body: NewBody): Row {
  const seq = ++lastSeq;
  const entry: RowBody = { id: (body.id as string | undefined) ?? rid('e_'), timestampMs: now(), ...body };
  const row = { seq, updatedSeq: seq, entryId: entry.id, kind: entry.kind, body: entry };
  rows(agentId).push(row);
  save();
  bus.emit('rows', agentId, [row]);
  return row;
}
export function update(agentId: string, row: Row, patch: Partial<RowBody>): Row {
  row.body = { ...row.body, ...patch };
  row.updatedSeq = ++lastSeq;
  save();
  bus.emit('rows', agentId, [row]);
  return row;
}
export function toWire(row: Row) {
  return {
    seq: BigInt(row.seq),
    updatedSeq: BigInt(row.updatedSeq),
    entryId: row.entryId,
    entryKind: row.kind,
    body: Buffer.from(JSON.stringify({ ...row.body, seq: row.seq })),
  };
}
export function list(agentId: string, beforeSeq?: number | null, limit?: number): Row[] {
  const all = rows(agentId).filter(row => !beforeSeq || row.seq < beforeSeq);
  return all.slice(-Math.max(1, limit || USUAL_ROWS));
}
export function since(agentId: string, afterUpdatedSeq: number): Row[] {
  return rows(agentId).filter(row => row.updatedSeq > afterUpdatedSeq);
}
export const find = (agentId: string, entryId: string): Row | null =>
  rows(agentId).find(row => row.entryId === entryId) || null;
export const onRows = (listener: Listener<[agentId: string, rows: Row[]]>) => {
  bus.on('rows', listener);
  return () => bus.off('rows', listener);
};

const live = new Map<string, number>();
export function setLive(agentId: string, running: boolean) {
  if (running) live.set(agentId, now());
  else live.delete(agentId);
  bus.emit('live', agentId, running);
}
export const isLive = (id: string) => live.has(id);
export const liveIds = () => [...live.keys()];
export const onLive = (listener: Listener<[agentId: string, running: boolean]>) => {
  bus.on('live', listener);
  return () => bus.off('live', listener);
};
export const onRoster = (listener: Listener<[agentId: string, kind: number, agent?: object]>) => {
  bus.on('roster', listener);
  return () => bus.off('roster', listener);
};
export const emitRoster = (agentId: string, kind: number, agent?: object) =>
  bus.emit('roster', agentId, kind, agent);
export const onStateChanged = (listener: Listener<[agentId: string, families: string[]]>) => {
  bus.on('state', listener);
  return () => bus.off('state', listener);
};
export const emitStateChanged = (agentId: string, families: string[]) => bus.emit('state', agentId, families);
