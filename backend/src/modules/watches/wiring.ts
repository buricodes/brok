import type { LeaveNote, RunBot } from './types.ts';

let run: RunBot | null = null;
let note: LeaveNote | null = null;

export function connect(runBot: RunBot, leaveNote: LeaveNote) {
  run = runBot;
  note = leaveNote;
}
export const runBot: RunBot = (...given) => run?.(...given);
export const leaveNote: LeaveNote = (...given) => note?.(...given);
