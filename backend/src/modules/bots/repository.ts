import { db, save } from '../../lib/store.ts';
import type { Arrangement } from '../../../shared/arrangement.ts';
import type { Agent } from '../../types/data.ts';
import type { ControlState } from './types.ts';

const ROOM = 2;

export const saveBots = () => save();
export const botOf = (id: unknown): Agent | undefined => db.agents[String(id || '')];
export const everyId = () => Object.keys(db.agents);
export const everyoneAndRooms = () => Object.values(db.agents);
export const everyBot = () => everyoneAndRooms().filter(({ kind }) => kind !== ROOM);
export const everyRoom = () => everyoneAndRooms().filter(({ kind }) => kind === ROOM);
export const isRoom = (id: string) => db.agents[id]?.kind === ROOM;
export const makeRoom = (bot: Agent) => {
  bot.kind = ROOM;
};
export const isLead = (id?: string) => id === db.settings.mainAgentId;
export const leadId = () => db.settings.mainAgentId;
export const ownerName = () => db.settings.firstName;
export const rowsOf = (id: string) => db.transcripts[id] ?? [];
export const forgetRows = (id: string) => {
  delete db.transcripts[id];
};
export const savedArrangement = (): Arrangement => db.settings.arrangement ?? { pins: [], groups: [] };
export function saveArrangement(arrangement: Arrangement) {
  db.settings.arrangement = arrangement;
  save();
}
export const everyRoutine = () => Object.values(db.routines);
export const everyCost = () => db.usage ?? [];

const isCalled = (bot: Agent, name: string) => bot.name.toLowerCase() === name.toLowerCase();
export const isNameTaken = (name: string) => everyoneAndRooms().some(bot => isCalled(bot, name));
export const findBot = (wanted: unknown): Agent | undefined =>
  db.agents[wanted as string] || everyoneAndRooms().find(bot => isCalled(bot, String(wanted || '')));

export const control = (): ControlState =>
  (db.control ??= { pausedAll: false, paused: {}, caps: { day: 0, month: 0 }, botCaps: {} });
