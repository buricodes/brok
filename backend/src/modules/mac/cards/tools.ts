import { db } from '../../../lib/store.ts';
import { cleanCard } from './cleanCard.ts';
import { editCard, hasCard, putCard } from './shownCard.ts';
import type { CardChange, CardInput } from './types.ts';
import { number, text } from '../../../lib/toolInput.ts';

async function showCard(agentId: string, input: CardInput) {
  if (agentId !== db.settings.mainAgentId) return 'Only Brok can show cards on the screen.';
  await putCard(cleanCard(input));
  return 'The card is in the notch. The user opens it from the card button.';
}

function changeCard(agentId: string, change?: CardChange) {
  if (agentId !== db.settings.mainAgentId) return 'Only Brok can change cards.';
  if (!hasCard()) return 'There is no card up right now. Use show_card.';
  return editCard(change || {});
}

export const TOOLS = [
  {
    name: 'show_card',
    description:
      "Put a card in the user's notch (a card button appears there and they open it), with Copy and Download buttons. Use it when an answer is easier to look at than to hear: a comparison, numbers, a list to tick off, a short summary of what you found with use_mac. Keep it short; say one sentence out loud and let the card hold the detail. A new card replaces the last one.",
    inputSchema: {
      type: 'object',
      required: ['title'],
      properties: {
        title: text('A few words'),
        text: text('Short summary, plain text, a few lines at most'),
        metrics: {
          type: 'array',
          description: 'Up to 4 headline numbers',
          items: {
            type: 'object',
            properties: {
              label: text(''),
              value: text('For example £129 or 42%'),
              note: text('Optional, for example down 8% on last week'),
            },
          },
        },
        items: {
          type: 'array',
          description:
            'A list. Give done true or false to make it a checklist the user can tick. Give do to put a button on that row',
          items: {
            type: 'object',
            properties: {
              text: text(''),
              done: { type: 'boolean' },
              do: {
                type: 'object',
                properties: {
                  label: text('Button text, one or two words, for example Do it or Book'),
                  send: text('What the user tells you when they press it, first person'),
                },
              },
            },
          },
        },
        takeaway: text('One line that says what the numbers mean, shown above them'),
        actions: {
          type: 'array',
          description:
            'Up to 3 buttons at the bottom, for example Approve, Pick this one, Do it. Pressing one sends you its send text, plus which checklist rows the user ticked',
          items: {
            type: 'object',
            properties: {
              label: text('One or two words'),
              send: text('What the user tells you when they press it, first person'),
            },
          },
        },
        bars: {
          type: 'array',
          description: 'A simple bar chart, up to 8 bars',
          items: { type: 'object', properties: { label: text(''), value: number('') } },
        },
        unit: text('Unit for bars, for example £ or min'),
        table: {
          type: 'object',
          description: 'Up to 6 columns and 12 rows',
          properties: {
            columns: { type: 'array', items: { type: 'string' } },
            rows: { type: 'array', items: { type: 'array', items: { type: 'string' } } },
          },
        },
      },
    },
    run: showCard,
  },
  {
    name: 'edit_card',
    description:
      "Change the card that is up in the user's notch: add rows, remove rows, tick or untick them, or change its title or text. Use it when they say add this to the list, take that off, tick the second one. Rows are numbered from 1 as listed in the context note. New rows can have a do button like in show_card.",
    inputSchema: {
      type: 'object',
      properties: {
        add: {
          type: 'array',
          description: 'Rows to add at the end',
          items: {
            type: 'object',
            properties: {
              text: text(''),
              done: { type: 'boolean' },
              do: {
                type: 'object',
                properties: {
                  label: text('One or two words'),
                  send: text('What the user tells you when they press it, first person'),
                },
              },
            },
          },
        },
        remove: { type: 'array', items: { type: 'number' }, description: 'Row numbers to take off' },
        tick: { type: 'array', items: { type: 'number' } },
        untick: { type: 'array', items: { type: 'number' } },
        title: text('New title, only if it should change'),
        text: text('New text, only if it should change'),
        takeaway: text('New takeaway, only if it should change'),
      },
    },
    run: changeCard,
  },
];
