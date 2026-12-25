import { now, rid } from '../../../lib/store.ts';
import * as Transcript from '../../../lib/transcript.ts';
import type { Agent } from '../../../types/data.ts';
import { botOf, forgetRows, saveBots } from '../repository.ts';
import { whoAnswers } from './whoAnswers.ts';
import { promptFor } from './words.ts';

type RunFresh = (
  agentId: string,
  text: string,
  onDone: (ok: boolean, out?: string | null) => void,
  transcriptId: string,
) => void;

const PASS = /^\s*PASS\.?\s*$/i;
const busy = new Set<string>();
const sentMeanwhile = new Map<string, string>();
let runFresh: RunFresh | null = null;

export const wire = (run: RunFresh) => {
  runFresh = run;
};

async function askMember(room: Agent, id: string) {
  const transcriptId = `room:${room.id}:${id}`;
  const said = await new Promise<string>(resolve =>
    runFresh!(
      id,
      promptFor(room, id),
      (ok, out) => resolve(ok ? String(out || '').trim() : ''),
      transcriptId,
    ),
  );
  forgetRows(transcriptId);
  saveBots();
  return PASS.test(said) ? '' : said;
}
function showReply(roomId: string, id: string, content: string) {
  Transcript.append(roomId, {
    id: rid('rm_'),
    kind: 'send-message',
    author: { id, name: botOf(id)!.name },
    message: { type: 'text', content },
    timestampMs: now(),
  });
}
async function letThemAnswer(room: Agent, roomId: string, ids: string[]) {
  busy.add(roomId);
  Transcript.setLive(roomId, true);
  try {
    for (const id of ids) {
      const said = await askMember(room, id);
      if (said) showReply(roomId, id, said);
    }
  } finally {
    busy.delete(roomId);
    Transcript.setLive(roomId, false);
  }
}

export async function onUserMessage(roomId: string, text: string) {
  const room = botOf(roomId);
  if (!room || !runFresh) return;
  const ids = await whoAnswers(room, text);
  if (!ids.length) {
    Transcript.append(roomId, {
      kind: 'notice',
      text: 'This room has no Bots yet. Add some members first.',
    });
    return;
  }
  if (busy.has(roomId)) {
    sentMeanwhile.set(roomId, text);
    return;
  }
  await letThemAnswer(room, roomId, ids);
  const next = sentMeanwhile.get(roomId);
  if (next === undefined) return;
  sentMeanwhile.delete(roomId);
  onUserMessage(roomId, next);
}
