import * as Config from '../../../config/config.ts';
import * as Transcript from '../../../lib/transcript.ts';
import * as Approvals from '../../approvals/index.ts';
import * as Privacy from '../../privacy/index.ts';
import * as QuickAnswer from '../quickAnswer/index.ts';
import { MID_JOB } from '../prompt/texts.ts';
import { running } from '../running.ts';
import type { Job, SendOptions, WhenDone } from '../types.ts';
import { giveWay } from './handingOver.ts';
import { runTurn } from './turn.ts';
import * as WaitingTurns from './waitingTurns.ts';

type Listener = WhenDone | null;

const HELLO =
  '[Brok system] You were just created by the user and this is the start of your chat. Introduce yourself in two or three short, warm sentences, based on your name and purpose, and ask what they would like help with. Do not use any tools.';

const listeners = (onDone?: Listener) => (onDone ? [onDone] : []);
const isFull = () => running.size >= Config.maxParallel();

function markWaiting(agentId: string, rowId: string) {
  const row = Transcript.find(agentId, rowId);
  if (row) Transcript.update(agentId, row, { waiting: true });
}

export function sendUserMessage(
  agentId: string,
  given: string,
  onDone?: Listener,
  options: SendOptions = {},
): Promise<void> | void {
  const text = Privacy.tuckAway(agentId, given);
  const job = running.get(agentId);
  if (options.rowId && ((job && !job.isTidying) || WaitingTurns.has(agentId)))
    markWaiting(agentId, options.rowId);
  if (job?.steer) return steer(agentId, job, text, onDone, options);
  if (job) {
    job.queue.push(text);
    if (options.fromUser) (job.fromUser ??= new Set()).add(text);
    job.later.push(...listeners(onDone));
    if (options.fromUser) giveWay(agentId);
    return;
  }
  const waiting = WaitingTurns.chatOf(agentId);
  if (waiting) {
    waiting.text += '\n\n' + text;
    waiting.done.push(...listeners(onDone));
    return;
  }
  if (isFull() || WaitingTurns.has(agentId)) {
    WaitingTurns.add({ agentId, text, done: listeners(onDone) });
    Transcript.setLive(agentId, true);
    return;
  }
  runTurn(agentId, text, listeners(onDone));
}

async function answerQuickly(agentId: string, job: Job, text: string) {
  const content = await QuickAnswer.answer(agentId, text, job.info!()).catch(() => '');
  if (content)
    Transcript.append(job.tid || agentId, { kind: 'message', role: 'assistant', content, aside: true });
  return content;
}
const noteAbout = (reply: string) =>
  reply
    ? `${MID_JOB.slice(0, -1)} While you were busy, a quick reply already went to them for you: "${reply}". Do not repeat it.]`
    : MID_JOB;

async function steer(
  agentId: string,
  job: Job,
  text: string,
  onDone: Listener | undefined,
  { fromUser }: SendOptions,
) {
  const isSlow = fromUser && QuickAnswer.inLongStep(job.info?.());
  const reply = isSlow ? await answerQuickly(agentId, job, text) : '';
  const message = fromUser ? `${noteAbout(reply)}\n\n${text}` : text;
  if (running.get(agentId) === job && job.steer!(message)) {
    Approvals.setTask(agentId, `${Approvals.taskOf(agentId)}\n\nThen: ${text}`.trim());
    job.done.push(...listeners(onDone));
    return;
  }
  job.steer = null;
  sendUserMessage(agentId, text, onDone, { fromUser });
}

export function runFresh(agentId: string, given: string, onDone?: Listener, tid?: string): void {
  const text = Privacy.tuckAway(agentId, given);
  if (running.has(agentId) || isFull()) {
    WaitingTurns.add({ agentId, text, done: listeners(onDone), fresh: true, tid });
    Transcript.setLive(agentId, true);
    return;
  }
  runTurn(agentId, text, listeners(onDone), true, tid);
}

export function kickstart(agentId: string) {
  sendUserMessage(agentId, HELLO);
}
