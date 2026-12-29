import { db, now, rid, save } from '../../lib/store.ts';
import * as Files from '../../lib/files.ts';
import * as Transcript from '../../lib/transcript.ts';
import { Questions as Asks, Reminders } from '../../modules/approvals/index.ts';
import * as Engine from '../../modules/engine/index.ts';
import * as MacControl from '../../modules/mac/index.ts';
import { Rooms } from '../../modules/bots/index.ts';
import * as Tasks from '../../modules/tasks/index.ts';
import { onCall } from './service.ts';
import type { ForBot } from './service.ts';

const TASKS_PAGE = 1;
const DISPATCHED = 2;
const ALREADY_SENT = 3;
const REFUSED = 4;
const MODE = 3;

interface SentMessage extends ForBot {
  text: string;
  messageId?: string;
  sentAtMs?: number | string;
  attachmentPaths?: string[];
  attachmentNames?: (string | undefined)[];
  sendPage?: number;
  taskId?: string;
  sent?: unknown;
  sentNote?: string;
  onDone?: (worked: boolean, said?: string) => void;
}
interface Page extends ForBot {
  beforeSeq?: number | string;
  limit?: number;
}

onCall('ListTranscriptEntries', ({ agentId, beforeSeq, limit }: Page) => ({
  entries: Transcript.list(agentId, Number(beforeSeq || 0), limit)
    .reverse()
    .map(Transcript.toWire),
  generation: Transcript.GENERATION,
  updatedSeqLocked: true,
}));

function writeDown(message: SentMessage, paths: string[], names: (string | undefined)[]) {
  const { agentId, messageId } = message;
  const clientNonce = messageId || undefined;
  paths.forEach((file, i) =>
    Transcript.append(agentId, {
      kind: 'user-attachment',
      file_path: file,
      name: names[i] || file.split('/').pop(),
      ...Files.describe(file),
      clientNonce,
    }),
  );
  return Transcript.append(agentId, {
    id: messageId || rid('m_'),
    clientNonce,
    kind: 'message',
    role: 'user',
    content: message.text,
    timestampMs: Number(message.sentAtMs) || now(),
    ...(paths.length ? { attachments: paths.map((path, i) => ({ path, name: names[i] })) } : {}),
    ...(message.sent ? { sent: message.sent } : {}),
  });
}

function passOn(message: SentMessage, text: string, rowId: string) {
  const { agentId, taskId } = message;
  if (message.sendPage === TASKS_PAGE || taskId)
    return Engine.sendUserMessage(agentId, Tasks.fromMessage(agentId, text, taskId));
  if (Rooms.isRoom(agentId)) return Rooms.onUserMessage(agentId, text);
  if (!message.sent && Asks.answer(agentId, text)) return;
  const joinsMac = message.sent ? '' : MacControl.Early.heardWhole(agentId, text);
  if (!message.sent && !joinsMac && MacControl.steer(agentId, text)) return;
  const stopGuessing = message.sent
    ? null
    : joinsMac
      ? MacControl.Early.whenAnswered()
      : MacControl.Early.guess(agentId, text);
  const onDone: SentMessage['onDone'] = (worked, said) => {
    stopGuessing?.();
    message.onDone?.(worked, said);
  };
  Engine.sendUserMessage(agentId, text + joinsMac, onDone, { fromUser: true, rowId });
}

onCall('SendUserMessage', (message: SentMessage) => {
  const { agentId, messageId, attachmentPaths: paths = [], attachmentNames: names = [] } = message;
  if (!db.agents[agentId])
    return {
      dispatched: false,
      delivery: REFUSED,
      refusal: { failureCode: 'not_found', message: 'No such Bot' },
    };
  if ((db.transcripts[agentId] ?? []).some(row => row.entryId === messageId))
    return { dispatched: true, delivery: ALREADY_SENT, mode: MODE };
  const row = writeDown(message, paths, names);
  Reminders.heard(agentId);
  passOn(message, message.text + Files.attachedNote(paths) + (message.sentNote || ''), row.entryId);
  return { dispatched: true, delivery: DISPATCHED, mode: MODE, workflowId: rid('wf_') };
});
onCall('GetSendStatus', () => ({}));
onCall('InterruptAgentRun', ({ agentId }: ForBot) => {
  Engine.interrupt(agentId);
  return {};
});

onCall('StartFreshConversation', ({ agentId }: ForBot) => {
  const bot = db.agents[agentId];
  if (!bot) return {};
  db.transcripts[agentId] = [];
  delete bot.localSession;
  delete bot.laneSeen;
  if (db.apiHistory) for (const lane of [bot.id, bot.id + ':open']) delete db.apiHistory[lane];
  if (Engine.canHandOver(bot.id)) {
    bot.wantsFresh = true;
    Engine.startHandover(bot.id);
  } else delete bot.sessionId;
  save();
  return {};
});
