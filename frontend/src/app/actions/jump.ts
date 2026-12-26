import type { Said } from '@shared/finder.ts';
import { chatStore } from '../state/chatStore.ts';
import { note } from '../state/note.ts';
import { openChat } from './chat.ts';

const MOST_LOADS = 40;
const MOST_FRAMES = 30;
const SHOWN_MS = 1900;

const lineOf = (rowId: string) =>
  document.querySelector(`#rows [data-line="${CSS.escape(`r:${rowId}`)}"]`)?.firstElementChild;

async function drawnLine(rowId: string) {
  for (let frame = 0; frame < MOST_FRAMES && !lineOf(rowId); frame++)
    await new Promise(requestAnimationFrame);
  return lineOf(rowId);
}

export async function jumpTo({ agentId, entryId }: Pick<Said, 'agentId' | 'entryId'>) {
  await openChat(agentId);
  const isStillHere = () => chatStore.state.botId === agentId;
  for (let load = 0; load < MOST_LOADS && isStillHere(); load++) {
    if (chatStore.row(entryId) || !chatStore.state.hasMore) break;
    await chatStore.loadEarlier();
  }
  if (!isStillHere()) return;
  const line = await drawnLine(entryId);
  if (!line) return note('That message is no longer in the chat');
  line.scrollIntoView({ block: 'center' });
  line.classList.add('found');
  setTimeout(() => line.classList.remove('found'), SHOWN_MS);
}
