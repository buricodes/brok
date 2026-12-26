import { db, now, save } from '../../../lib/store.ts';
import * as Box from '../../computers/index.ts';
import * as Signins from '../../logins/index.ts';
import { PostStopped, publish } from '../browser/index.ts';
import * as Cards from '../cards.ts';
import { failed, failureFrom, succeeded } from './outcome.ts';
import { computerPort } from './port.ts';

const queued = new Set<string>();
let queue: Promise<unknown> = Promise.resolve();
export const isQueued = (itemId: string) => queued.has(itemId);

export function inTurn(work: () => Promise<unknown>) {
  queue = queue.then(work).catch(error => console.error('x post', error.message));
  return queue;
}

export function enqueue(agentId: string, cardId: string, itemId: string) {
  queued.add(itemId);
  return inTurn(() => post(agentId, cardId, itemId)).finally(() => queued.delete(itemId));
}

async function post(agentId: string, cardId: string, itemId: string) {
  const { item } = Cards.findItem(agentId, cardId, itemId);
  if (!['wait', 'later'].includes(item.status)) return;
  const agent = db.agents[agentId]!;
  try {
    Cards.checkReady(agentId, item);
  } catch (error) {
    return failed(agentId, cardId, item, { why: 'fail', text: (error as Error).message });
  }

  let sending = false;
  const onSending = () => {
    sending = true;
    agent.xLast = now();
    Cards.updateItem(agentId, cardId, itemId, { sending: true });
  };
  Cards.updateItem(agentId, cardId, itemId, { status: 'posting', sending: false });
  Signins.borrow(agentId, true);
  Box.hold(agentId);
  try {
    const port = await computerPort(agentId);
    if (!port) throw new PostStopped('fail', `${agent.name}'s computer did not start.`);
    const result = await publish(agentId, port, {
      to: item.to,
      me: agent.xHandle || '',
      posts: item.posts,
      onSending,
    });
    succeeded(agentId, cardId, item, result);
  } catch (error) {
    if ((error as PostStopped).why === 'who') {
      agent.xHandle = (error as PostStopped).me;
      save();
    }
    failed(agentId, cardId, item, failureFrom(error as Error, sending));
  } finally {
    Signins.borrow(agentId, false);
  }
}
