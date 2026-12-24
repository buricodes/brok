import { db, now, save } from '../store.mjs';
import * as Handover from '../handover.mjs';

const NOTES_MAX = 5;
export function noteRoutine(agentId, name, said) {
  const agent = db.agents[agentId];
  if (!agent || !said) return;
  (agent.routineNotes ??= []).push({ name, at: now(), said: said.slice(0, 1200) });
  agent.routineNotes = agent.routineNotes.slice(-NOTES_MAX);
  save();
}
export function tellQuietly(agentId, text) {
  const agent = db.agents[agentId];
  if (!agent) return;
  agent.quietNotes = [...(agent.quietNotes || []), String(text).slice(0, 5000)].slice(-6);
  save();
}
export function withRoutineNotes(agent, text) {
  if (agent.quietNotes?.length) {
    text =
      agent.quietNotes.map(n => `[Brok system] Since your last message: ${n}`).join('\n') + '\n\n' + text;
    delete agent.quietNotes;
    save();
  }
  const notes = agent.routineNotes;
  if (!notes?.length) return text;
  delete agent.routineNotes;
  save();
  return (
    '[Brok system] While you were away, your routines ran in their own sessions and reported this in your chat:\n' +
    notes.map(n => `- “${n.name}” (${new Date(n.at).toLocaleString()}): ${n.said}`).join('\n') +
    '\n\n' +
    text
  );
}

export function afresh(asked, rows) {
  const did = rows
    .filter(r => r.body.status === 'completed')
    .map(r => `- ${r.body.name}: ${String(r.body.summary || '').slice(0, 160)}`)
    .slice(-40);
  if (!did.length) return asked;
  return `[Brok system] Your last model ran out in the middle of this job, so you carry on with it now. These steps are already finished. Do not repeat them, above all anything that was sent, posted, bought or deleted:\n${did.join('\n')}\nCheck where things stand, then finish what is left. The job, which still needs doing even if you see it above:\n\n${asked}`;
}
export const LOST = /No conversation found with session ID/i;
export function afterLost(agent, text) {
  const rows = Handover.recentMessages(agent.id);
  while (rows.length && rows.at(-1).from === 'User' && text.includes(rows.at(-1).text)) rows.pop();
  if (!rows.length) return text;
  return (
    '[Brok system] Your earlier session could not be opened, so this is a new one and you are still the same Bot. These are the latest messages of your chat with the user, for context. Do not repeat anything you already did:\n' +
    rows.map(m => `${m.from} (${new Date(m.at).toLocaleString()}): ${m.text}`).join('\n\n') +
    '\n\n[Brok system] The new message starts here:\n' +
    text
  );
}
