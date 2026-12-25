import { z } from 'zod';
import { callBrok } from '@/lib/api.ts';
import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';
import { wait } from '@/lib/wait.ts';
import { chatStore } from '../state/chatStore.ts';
import { note, noteProblem } from '../state/note.ts';

const LOOKS = 30;
const LOOK_AGAIN_MS = 100;
const madeSchema = z.object({ id: z.string() });

let isMaking = false;

async function showCard(id: string, botId: string) {
  for (let look = 0; look < LOOKS && chatStore.state.botId === botId; look++) {
    const card = document.querySelector(`[data-post-card="${CSS.escape(id)}"]`);
    if (card)
      return card.scrollIntoView({ block: 'center', behavior: prefersLessMotion() ? 'auto' : 'smooth' });
    await wait(LOOK_AGAIN_MS);
  }
}

export async function makePost(rowId: string, words: string) {
  if (isMaking) return;
  isMaking = true;
  const { botId } = chatStore.state;
  try {
    const { id } = await callBrok('x-make', { agentId: botId, row: rowId, words }, madeSchema);
    await showCard(id, botId);
  } catch (problem) {
    noteProblem(problem);
  } finally {
    isMaking = false;
  }
}

export function makePostQuietly(rowId: string, words: string) {
  if (!isMaking) note('Making a card');
  return makePost(rowId, words);
}
