import * as Changes from './changes/index.ts';
import { changeWatch, removeWatch } from './changing.ts';
import { showInChat } from './draftCards.ts';
import { draft } from './drafts.ts';
import { botName, mainBotId, watches } from './repository.ts';
import { list, type watchOut } from './shown.ts';
import { fenced, short } from './texts.ts';
import { LEAST_MINUTES } from './timing.ts';
import type { WatchChange, WatchDraft, WatchRequest } from './types.ts';

interface ToolAsked extends WatchRequest {
  tell_when?: string;
  every_minutes?: number;
}
interface ToolChange extends WatchChange {
  id: string;
  stop?: boolean;
  tell_when?: string;
  every_minutes?: number;
}

const MOST_PARTS = 25;
const text = (description: string) => ({ type: 'string', description });

function ownWatch(agentId: string, id: string) {
  const watch = watches()[id];
  if (!watch || (watch.agentId !== agentId && agentId !== mainBotId()))
    throw new Error('You do not watch anything by that id. See list_watches.');
  return watch;
}

function partsToChoose({ parts = [] }: WatchDraft) {
  const lines = parts.slice(0, MOST_PARTS).map(part => short(part.text, 80));
  return `\nParts on the page: ${fenced(lines.join('\n'))}`;
}

function sayDraft(made: WatchDraft) {
  const { missed, items } = made;
  const notFound = missed
    ? ` The text “${missed}” was not found on the page, so it is set to the whole page. The user can click the right part, or call this again with text from this list.`
    : '';
  const seen = fenced(short(made.text, 600) || `${items?.length ?? 0} items`);
  return `The user sees this in the chat now, with a Start watching button, and can change the choices there. Say in one short line what you would watch; do not repeat the choices and do not set up a routine for it as well.${notFound}\nIt sees now: ${seen}${missed ? partsToChoose(made) : ''}`;
}

const forBot = (watch: ReturnType<typeof watchOut>) => ({
  id: watch.id,
  bot: botName(watch.agentId),
  name: watch.name,
  where: watch.where,
  link: watch.url || undefined,
  sees: watch.sees,
  tells: watch.cond.say,
  looks: watch.often,
  then: watch.then || undefined,
  on: watch.on,
  problem: watch.fault?.text,
  last_changes: watch.events.map(({ at, line }) => `${new Date(at).toLocaleString('en-GB')}: ${line}`),
});

export const TOOLS = [
  {
    name: 'watch_for',
    description:
      'Keep an eye on something for the user and be woken only when it changes. Brok looks by itself on a timer without using any AI, so this is far cheaper than a routine: use it whenever the user wants to know when something changes (a price, stock, a web page, a feed, new issues or a page in a connected app, an email from someone). Pass ONE of: link (a web page or feed), app with tool and input (a tool of a connected app that only reads, see app_tools), or from / words (email). For a page, pass part with the exact text now on the page that matters, such as "£1,099", so only that part is watched. The user sees it in the chat and presses Start watching.',
    inputSchema: {
      type: 'object',
      properties: {
        name: text('Short name for the user, such as "Price of the MacBook Air"'),
        link: text('Web page or feed to watch'),
        part: text('Exact text on the page now that should be watched'),
        app: text('Connected app'),
        tool: text('Name of its tool that only reads'),
        input: { type: 'object', description: 'Input for that tool' },
        from: text('Email: name or address it comes from'),
        words: text('Email: words in the subject or text'),
        tell_when: {
          type: 'string',
          enum: Changes.CONDS,
          description:
            'any change, big change, lower or higher number, below or above value, has or lacks the words in value, new item on a list',
        },
        value: text('Number or words for below, above, has, lacks'),
        every_minutes: {
          type: 'number',
          description: `How often to look, at least ${LEAST_MINUTES}. 30 is fine for most things`,
        },
        then: text(
          'Optional: what you should do when it changes, as instructions to yourself, such as "Check if another shop is cheaper". Leave out when telling the user is enough; then no AI is used at all',
        ),
      },
    },
    run: async (agentId: string, { tell_when: when, every_minutes: every, ...asked }: ToolAsked) => {
      const made = await draft(agentId, { ...asked, when, every });
      showInChat(made);
      return sayDraft(made);
    },
  },
  {
    name: 'list_watches',
    description:
      'What you keep an eye on for the user (the main Bot sees every Bot’s), with the last changes.',
    inputSchema: { type: 'object', properties: {} },
    run: (agentId: string) => {
      const watched = list(agentId === mainBotId() ? '' : agentId);
      return watched.length
        ? fenced(JSON.stringify(watched.map(forBot), null, 1))
        : 'Nothing is watched yet.';
    },
  },
  {
    name: 'change_watch',
    description: 'Change, pause or stop something you watch, only when the user asks for it.',
    inputSchema: {
      type: 'object',
      required: ['id'],
      properties: {
        id: text('From list_watches'),
        stop: { type: 'boolean', description: 'Stop watching for good' },
        on: { type: 'boolean', description: 'false pauses it, true starts it again' },
        tell_when: { type: 'string', enum: Changes.CONDS },
        value: text('For below, above, has, lacks'),
        every_minutes: { type: 'number' },
        then: text('What to do when it changes. Empty means only tell the user'),
        name: text(''),
      },
    },
    run: (agentId: string, asked: ToolChange) => {
      const { id, name } = ownWatch(agentId, asked.id);
      if (asked.stop) {
        removeWatch(id);
        return `Stopped watching “${name}”.`;
      }
      const { value, then, on } = asked;
      const change = { is: asked.tell_when, value, every: asked.every_minutes, then, on, name: asked.name };
      const changed = changeWatch(id, change);
      const state = changed.on ? `watched ${changed.often}` : 'paused';
      return `“${changed.name}” is ${state}. It tells the user when: ${changed.cond.say}.`;
    },
  },
];
