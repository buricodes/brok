import { db, now, save } from '../../../lib/store.ts';
import { sendUserMessage } from './sending.ts';
import { REFLECTION } from './turn.ts';

const EVERY_MS = 7 * 24 * 60 * 60_000;
const QUESTION =
  REFLECTION +
  ' Take a quiet moment to reflect on your recent chats with the user. If you have grown as a character, update who you are with evolve_self: your voice, your humour, opinions you hold, running jokes between you, and how you two work best together. Fold any lasting facts into remember and repeatable know-how into save_skill. Keep this to a sentence or two, do not notify the user, and do not start any task.';

export function reflectWhenDue() {
  for (const [id, agent] of Object.entries(db.agents)) {
    agent.lastReflectAt ??= agent.createdAtMs || now();
    if (now() - agent.lastReflectAt < EVERY_MS) continue;
    agent.lastReflectAt = now();
    save();
    if ((db.transcripts[id]?.length ?? 0) > 1) sendUserMessage(id, QUESTION);
  }
}
