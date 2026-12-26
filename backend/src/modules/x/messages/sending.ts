import { db, now, save } from '../../../lib/store.ts';
import type { XMessage } from '../../../../../shared/xMessage.ts';
import { Attention } from '../../approvals/index.ts';
import * as Box from '../../computers/index.ts';
import * as Signins from '../../logins/index.ts';
import { PostStopped } from '../browser/index.ts';
import * as Cards from '../cards.ts';
import { computerPort, failureFrom, inTurn, UNDO_TIME } from '../schedule/index.ts';
import type { Failure } from '../types.ts';
import { changeMessage, findMessage, sentToday } from './card.ts';
import { deliver } from './deliver.ts';

const MOST_A_DAY = 30;
const timers = new Map<string, NodeJS.Timeout>();

function requireAllowed(agentId: string) {
  const agent = db.agents[agentId];
  if (!agent?.xPosting)
    throw new PostStopped('fail', `Sending is off for ${agent?.name ?? 'this Bot'}. Turn it on first.`);
  if (sentToday(agentId) >= MOST_A_DAY)
    throw new PostStopped('fail', `That is ${MOST_A_DAY} messages in a day. More looks like spam to X.`);
  return agent;
}

export function sendSoon(agentId: string, message: XMessage) {
  requireAllowed(agentId);
  if (!message.text.trim()) throw new Error('Write something first.');
  const wait = { sendAt: now() + UNDO_TIME, waitMs: UNDO_TIME };
  changeMessage(agentId, message.id, { ...message, ...wait, isQueued: false, status: 'wait', fault: null });
  const go = async () => {
    changeMessage(agentId, message.id, { isQueued: true });
    await inTurn(() => send(agentId, message.id, wait.sendAt));
  };
  const goSafely = () => void go().catch((error: Error) => console.error('x message', error.message));
  timers.set(message.id, setTimeout(goSafely, UNDO_TIME));
}

export function takeBack(agentId: string, id: string) {
  const { status } = findMessage(agentId, id).message;
  if (status !== 'wait' && status !== 'unsure') throw new Error('Too late, it is already on its way.');
  clearTimeout(timers.get(id));
  changeMessage(agentId, id, { status: 'edit', fault: null, isPressed: false });
}

function failed(agentId: string, { id, handle }: XMessage, { why, text, me }: Failure & { me?: string }) {
  const isUnsure = why === 'unsure';
  const agent = db.agents[agentId]!;
  if (me) {
    agent.xHandle = me;
    save();
  }
  changeMessage(agentId, id, {
    status: isUnsure ? 'unsure' : 'edit',
    isPressed: false,
    fault: { why, text },
  });
  const title = isUnsure ? 'Not sure your message went out' : 'Your message did not go out';
  Attention.pushAlert({ botId: agentId, botName: agent.name, title, message: text, level: 'attention' });
  const outcome = isUnsure ? 'may or may not have gone out' : 'did not go out';
  Cards.tell(agentId, `the private message to @${handle} on X ${outcome}: ${text} Do not send it yourself.`);
}

async function deliverFrom(agentId: string, { id, handle, text }: XMessage) {
  const agent = requireAllowed(agentId);
  const port = await computerPort(agentId);
  if (!port) throw new PostStopped('fail', `${agent.name}'s computer did not start.`);
  const onPressing = () => changeMessage(agentId, id, { isPressed: true });
  agent.xHandle = await deliver(port, { handle, text, me: agent.xHandle ?? '', onPressing });
  save();
}

async function send(agentId: string, id: string, sendAt: number) {
  timers.delete(id);
  const { message } = findMessage(agentId, id);
  if (message.status !== 'wait' || message.sendAt !== sendAt) return;
  changeMessage(agentId, id, { status: 'sending', isPressed: false });
  Signins.borrow(agentId, true);
  Box.hold(agentId);
  try {
    await deliverFrom(agentId, message);
    changeMessage(agentId, id, { status: 'sent', sentAt: now(), isPressed: false });
    Cards.tell(
      agentId,
      `Brok sent this private message to @${message.handle} on X for the user:\n${message.text}`,
    );
  } catch (error) {
    failed(agentId, message, failureFrom(error as Error, !!findMessage(agentId, id).message.isPressed));
  } finally {
    Signins.borrow(agentId, false);
  }
}
