import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { db, save } from '../../lib/store.ts';
import type { MapClip, Memory } from './types.ts';

const CLIPS = path.join(os.homedir(), 'Brok/library/index.json');

export const memories = () => db.memories;
export const refused = () => (db.memoryRejects ??= []);
export const saveMemories = () => save();
export function keepMemories(isKept: (memory: Memory) => boolean) {
  db.memories = db.memories.filter(isKept);
}

export const mainBotId = () => db.settings.mainAgentId;
export const agents = () => Object.values(db.agents || {});
export const agentIds = () => Object.keys(db.agents);
export const agentById = (id: string) => db.agents[id];
export const routines = () => Object.values(db.routines || {});
export const inboxItems = () => db.inbox || [];
export const emailAccounts = () => db.emailAccounts || [];
export const tasksOf = (agentId: string) => db.tasks?.[agentId] || [];
export const memoriesOnMap = () => (db.memories || []).filter(({ status }) => status !== 'proposed');

export function clips(): MapClip[] {
  try {
    const list = JSON.parse(fs.readFileSync(CLIPS, 'utf8'));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

function clipsChangedAt() {
  try {
    return fs.statSync(CLIPS).mtimeMs;
  } catch {
    return 0;
  }
}

export const mapVersion = () =>
  [
    clipsChangedAt(),
    (db.memories || []).length,
    inboxItems().length,
    routines().length,
    agents().length,
  ].join(':');
