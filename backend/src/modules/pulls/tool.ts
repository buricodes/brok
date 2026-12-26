import { addWatch, changeWatch, openWatches } from './card.ts';
import { linkTo, watchFrom } from './following.ts';
import { readPull } from './github.ts';

interface FollowRequest {
  link?: unknown;
  file?: unknown;
}

async function followPull(agentId: string, { link: address, file }: FollowRequest) {
  const link = linkTo(String(address ?? ''));
  const found = await readPull(link).catch(() => {
    throw new Error(
      'GitHub did not show that pull request. A private one needs gh signed in on this computer.',
    );
  });
  const words = watchFrom(found, link, String(file ?? ''));
  const open = openWatches().find(entry => entry.agentId === agentId && entry.watch.link === link.link);
  if (open) {
    const hasNewCode = open.watch.hasNewCode || open.watch.head !== words.head;
    changeWatch(agentId, open.watch.id, { ...words, hasNewCode });
    return 'You already follow it, and the card in this chat is up to date.';
  }
  addWatch(agentId, { ...words, toldHead: words.stage === 'ready' ? words.head : undefined });
  return 'The pull request is in this chat as a card that keeps itself up to date and stops once it is merged or closed. The user merges it there, so never merge it yourself. No routine or watch is needed for it. Do not repeat what the card shows.';
}

export const TOOLS = [
  {
    name: 'follow_pull_request',
    description:
      'Follow one pull request on GitHub until it is merged or closed. It appears in this chat as a card with the changed lines, what people say and who it waits for, and the user can merge it there when only they are left. Use it when the user wants a pull request watched, followed or kept an eye on. Costs nothing while it waits.',
    inputSchema: {
      type: 'object',
      required: ['link'],
      properties: {
        link: { type: 'string', description: 'Link of the pull request' },
        file: {
          type: 'string',
          description: 'Path of the changed file that matters most, shown in the card',
        },
      },
    },
    run: followPull,
  },
];
