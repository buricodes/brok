import path from 'node:path';
import { db, now, save } from '../../../lib/store.ts';
import type { Agent } from '../../../types/data.ts';
import { Attention } from '../../approvals/index.ts';
import * as Inbox from '../../inbox/index.ts';
import { PostStopped } from '../browser/index.ts';
import * as Cards from '../cards.ts';
import { postUrl } from '../links.ts';
import type { Failure, Fault, Item, Post, PostedEntry } from '../types.ts';

interface Outcome {
  title: string;
  forBot: string;
  changes: Partial<Item>;
}

function describeFailure(agent: Agent, item: Item, { why, text, ids = [] }: Failure): Outcome {
  const partly = ids.length > 0 && item.posts.length > 1;
  if (why === 'unsure')
    return {
      title: 'Not sure your post went out',
      forBot: 'may or may not have gone out',
      changes: { status: 'unsure', fault: { why, text } },
    };
  if (partly)
    return {
      title: 'Your thread stopped halfway',
      forBot: 'went out only in part',
      changes: {
        status: 'posted',
        postedAt: now(),
        ids,
        url: postUrl(agent.xHandle, ids[0]!),
        fault: {
          why: 'part',
          text: `${ids.length} of ${item.posts.length} posts went out, then X stopped. ${text}`,
        },
      },
    };
  return {
    title: why === 'check' ? 'X wants to know it is you' : 'Your post did not go out',
    forBot: 'did not go out',
    changes: { status: 'edit', fault: { why, text } },
  };
}

function stopPlanned(agentId: string, fault: Fault) {
  for (const { cardId, item } of Cards.activeItems(agentId))
    if (item.status === 'later') Cards.updateItem(agentId, cardId, item.id, { status: 'edit', fault });
}

export function failed(agentId: string, cardId: string, item: Item, failure: Failure) {
  const agent = db.agents[agentId]!;
  const { title, forBot, changes } = describeFailure(agent, item, failure);
  Cards.updateItem(agentId, cardId, item.id, changes);
  if (['check', 'out'].includes(failure.why)) stopPlanned(agentId, { why: failure.why, text: failure.text });

  const userMayBeAway = item.status === 'later';
  if (userMayBeAway || failure.why === 'check' || changes.status !== 'edit') {
    const message = changes.fault!.text;
    Inbox.add({
      botId: agentId,
      section: 'heads',
      title,
      message: `${message} Your words are kept in ${agent.name}'s chat.`,
      level: 'attention',
      key: `xpost:${item.id}`,
    } as never);
    Attention.pushAlert({ botId: agentId, botName: agent.name, title, message, level: 'attention' });
  }
  Cards.tell(agentId, `a post the user approved for X ${forBot}: ${failure.text} Do not post it yourself.`);
}

export function succeeded(
  agentId: string,
  cardId: string,
  item: Item,
  { ids, me }: { ids: string[]; me: string },
) {
  const agent = db.agents[agentId]!;
  const [first] = item.posts as [Post, ...Post[]];
  const url = postUrl(me, ids[0]!);
  const entry: PostedEntry = {
    at: now(),
    id: ids[0]!,
    reply: !!item.to,
    text: Cards.oneLine(first.text, 160),
    clip: first.clip ? path.basename(first.clip) : '',
  };
  agent.xHandle = me;
  agent.xLog = [...(agent.xLog || []), entry].slice(-80);
  save();
  Cards.updateItem(agentId, cardId, item.id, { status: 'posted', postedAt: entry.at, ids, url, fault: null });
  const words = item.posts.map(part => part.text).join('\n\n');
  const answered = item.to ? `, as a reply to ${item.to.url}` : '';
  Cards.tell(agentId, `Brok posted this on X for the user${answered} (${url}):\n${words.slice(0, 2500)}`);
}

export function failureFrom(error: Error, sending: boolean): Failure {
  if (error instanceof PostStopped) return error;
  console.error('x post', error.message);
  return sending
    ? { why: 'unsure', text: 'The connection dropped while posting.' }
    : { why: 'fail', text: 'The Bot’s browser stopped answering, so nothing was posted.' };
}
