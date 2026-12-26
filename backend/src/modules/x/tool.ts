import { db } from '../../lib/store.ts';
import * as Cards from './cards.ts';
import { MESSAGE_TOOL } from './messages/tool.ts';
import type { Clip, Draft, DraftRequest } from './types.ts';

const MOST_ITEMS = 8;

async function rewrite(agentId: string, number: unknown, draft: Draft) {
  const row = (db.transcripts[agentId] || []).findLast(each =>
    Cards.cardOf(each)?.items.some(item => item.status === 'edit'),
  );
  if (!row)
    throw new Error('There is no open post in this chat to change. Leave change out to write a new one.');
  const { id: cardId, items } = Cards.cardOf(row)!;
  const item = items[Math.max(1, Number(number)) - 1];
  if (!item) throw new Error(`That card has ${items.length} posts.`);
  Cards.requireOpen(item);

  const fresh = await Cards.createItem(agentId, { ...draft, reply_to: undefined });
  const keepsClip = !draft.clip && !draft.thread && item.posts.length === 1;
  if (keepsClip) fresh.posts[0]!.clip = item.posts[0]!.clip;
  const isNew = (clip: Clip) => !fresh.clips.some(each => each.path === clip.path);
  Cards.updateItem(agentId, cardId, item.id, {
    posts: fresh.posts,
    clips: [...fresh.clips, ...item.clips.filter(isNew)].slice(0, 20),
    fault: null,
    rev: (item.rev || 0) + 1,
  });
  return 'Changed in the card in this chat. Do not repeat the words in your reply.';
}

export async function draftPost(agentId: string, { title, items, change }: DraftRequest) {
  const drafts = ([] as Draft[]).concat(items || []).slice(0, MOST_ITEMS);
  if (!drafts.length) throw new Error('Pass at least one post in items.');
  if (change) return rewrite(agentId, change, drafts[0]!);

  const made = [];
  for (const draft of drafts) made.push(await Cards.createItem(agentId, draft));
  await Cards.addCard(agentId, { title, items: made });
  const subject = made.length === 1 ? 'The post is' : `${made.length} posts are`;
  return `${subject} in this chat as a card. The user can edit, post, schedule or skip. Nothing is posted until they press Post, and Brok does the posting, so never post it yourself and do not say it was posted. Do not repeat the words in your reply. To change one, call draft_x_post with change set to its number in the card.`;
}

const text = (description: string) => ({ type: 'string', description });
const draftSchema = {
  type: 'object',
  properties: {
    text: text("The words of the post or reply, in the user's own voice"),
    thread: {
      type: 'array',
      description: 'For a thread: every post in order, instead of text',
      items: { type: 'object', properties: { text: { type: 'string' }, clip: { type: 'string' } } },
    },
    clip: text('Full path of a video or picture to go with it'),
    other_clips: {
      type: 'array',
      items: { type: 'string' },
      description: 'Up to 5 other clips the user may choose instead',
    },
    reply_to: text('For a reply: the full link of the post'),
    author: text('Name of who wrote that post'),
    post_text: text('The words of that post, exactly'),
    posted_at: text('When it was posted, ISO 8601, from the time element'),
    views: { type: 'number' },
    replies: { type: 'number' },
  },
};

export const TOOLS = [
  {
    name: 'draft_x_post',
    description:
      'Suggest a post, a reply or a thread for X (Twitter). It appears in this chat as a card the user can edit, post with one press, schedule or skip. Use it when the user asks for something to post or reply, or when a suggestion is ready to go out as it stands. A normal message is fine for news, ideas and alternatives: put the exact words of each suggestion in its own ``` block with the link of the post it answers just above, and the user can turn that into a card with one press. Do not send the same suggestion both ways. Put several suggestions in one call, best first. Never type into or press Post on X yourself: Brok does that after the user presses Post. To rewrite a suggestion that is still open, set change to its number and pass one item with the new words.',
    inputSchema: {
      type: 'object',
      required: ['items'],
      properties: {
        title: text('One short line above the card, for example "This one is climbing fast."'),
        change: { type: 'number', description: 'Number of the open suggestion to rewrite, starting at 1' },
        items: { type: 'array', maxItems: MOST_ITEMS, items: draftSchema },
      },
    },
    run: draftPost,
  },
  MESSAGE_TOOL,
];
