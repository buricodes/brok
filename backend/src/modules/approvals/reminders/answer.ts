import * as Transcript from '../../../lib/transcript.ts';
import { currentEngine } from './engine.ts';
import {
  allChats,
  botOf,
  changeReminder,
  close,
  HOW,
  isReminder,
  rowsOf,
  saveQuestions,
  setHow,
} from './repository.ts';
import { CARRY_ON_MS, UNDO_MS } from './times.ts';
import type { Reminder, ReminderRow } from '../types.ts';

interface ReminderPress {
  agentId?: string;
  rowId?: string;
  undo?: boolean;
  leave?: boolean;
  pick?: string | number;
}
interface Pressed {
  id: string;
  row: ReminderRow;
  reminder: Reminder;
}

const ROWS_TO_CHANGE = 60;
const OK = { ok: true };
const goingOut = new Map<string, NodeJS.Timeout>();

function pressedReminder({ agentId, rowId }: ReminderPress): Pressed {
  const id = String(agentId || '');
  const row = botOf(id) && Transcript.find(id, String(rowId || ''));
  if (!row || !isReminder(row)) throw new Error('That question is not open any more');
  return { id, row, reminder: row.body.message.again };
}

function sendAnswer(id: string, rowId: string) {
  const row = Transcript.find(id, rowId) as ReminderRow | null;
  goingOut.delete(rowId);
  if (!row) return;
  const { options, chose, yours, text } = row.body.message.again;
  const { label } = options[chose!]!;
  changeReminder(id, row, { status: 'done' });
  const choice = yours ? `They told you to choose, and you take: “${label}”.` : `They chose: “${label}”.`;
  currentEngine()!.sendUserMessage(
    id,
    `[Brok system] You reminded the user about your open question (“${text}”). ${choice} Carry on with it now. Everything that normally needs their approval still does.`,
  );
}

function undo({ id, row, reminder }: Pressed) {
  const waiting = goingOut.get(row.entryId);
  if (reminder.status === 'going' && waiting) {
    clearTimeout(waiting);
    goingOut.delete(row.entryId);
    changeReminder(id, row, { status: 'ask', chose: -1, yours: false });
    return OK;
  }
  if (reminder.status !== 'left') throw new Error('It has already started');
  changeReminder(id, row, { status: 'ask' });
  return OK;
}
function leave({ id, row, reminder }: Pressed) {
  close(id);
  changeReminder(id, row, { status: 'left' });
  currentEngine()!.tellQuietly(
    id,
    `the user does not want to go on with “${reminder.text}” for now. Do not bring it up again unless they do.`,
  );
  return OK;
}
function choose({ id, row, reminder }: Pressed, pick?: string | number) {
  const yours = pick === 'you';
  const chose = yours ? reminder.pick : Number(pick);
  if (!reminder.options[chose]) throw new Error('Pick one of the answers');
  close(id);
  changeReminder(id, row, { status: 'going', chose, yours });
  goingOut.set(
    row.entryId,
    setTimeout(() => sendAnswer(id, row.entryId), UNDO_MS),
  );
  saveQuestions();
  return OK;
}

export function press(given: ReminderPress) {
  const pressed = pressedReminder(given);
  if (given.undo) return undo(pressed);
  if (pressed.reminder.status !== 'ask') throw new Error('That question is not open any more');
  return given.leave ? leave(pressed) : choose(pressed, given.pick);
}

export function changeHow({ agentId, how }: { agentId?: string; how: string }) {
  const bot = botOf(String(agentId || ''));
  if (!bot || !HOW.includes(how)) throw new Error('No such Bot');
  setHow(bot.id, how);
  if (how === 'never') close(bot.id);
  saveQuestions();
  for (const row of rowsOf(bot.id).slice(-ROWS_TO_CHANGE))
    if (isReminder(row)) changeReminder(bot.id, row, { how });
  return { how };
}

export function sendLeftOver() {
  for (const [id, rows] of allChats())
    for (const row of rows)
      if (isReminder(row) && row.body.message.again.status === 'going')
        setTimeout(() => currentEngine() && sendAnswer(id, row.entryId), CARRY_ON_MS).unref();
}
