import { showNews } from './news.ts';
import { showSpace } from './space.ts';
import { showTeamWork, updateTeamWork } from './teamWork.ts';

const text = (description: string) => ({ type: 'string', description });
const number = (description: string) => ({ type: 'number', description });
const list = (description: string) => ({ type: 'array', items: { type: 'string' }, description });

const PART = {
  type: 'object',
  required: ['bot', 'kind', 'job'],
  properties: {
    bot: text('Bot name or id'),
    kind: {
      type: 'string',
      enum: ['place', 'words', 'sum', 'other'],
      description:
        'What comes out: place (somewhere to go or something to get, shown as a large photo), words (a text such as an invitation), sum (what it costs), other',
    },
    job: text('What this Bot does, a few words, like "Find a table for eight"'),
  },
};

export const TOOLS = [
  {
    name: 'show_team_work',
    description:
      'When you split one job between two to four Bots, show it in the chat as one plan that fills in while they work: the photo of the place, the text that gets written, the cost adding up. Call it once, before you hand out the parts with message_bot.',
    inputSchema: {
      type: 'object',
      required: ['title', 'parts'],
      properties: {
        title: text('Short, like "Dinner on Saturday"'),
        parts: { type: 'array', items: PART, description: '2 to 4 parts' },
        limit: number('Optional: the most it may cost'),
        currency: text('Three letters, like EUR'),
        button: {
          type: 'object',
          description: 'Optional: the one thing left to do once every part is done',
          required: ['label', 'words'],
          properties: {
            label: text('On the button, starts with a verb, like "Send the eight invitations"'),
            words: text('What the user says to you by pressing it'),
          },
        },
      },
    },
    run: showTeamWork,
  },
  {
    name: 'update_team_work',
    description:
      'Keep your own part of a plan the team works on up to date for the user. Call it when you start something new, when you have something to show, and once with done when your part is finished. Only say what is true.',
    inputSchema: {
      type: 'object',
      properties: {
        part: number('Only when you have two parts: its number in the plan, from 1'),
        doing: text('What you do now or what came out, a few words, like "They have the long table"'),
        done: { type: 'boolean', description: 'true when your part is finished' },
        title: text('For a place: its name and time, like "Taberna Alta, 20:00"'),
        picture: text('For a place: web address of a photo of it, never a logo'),
        words: text('For a text: the whole text as it is now'),
        people: list('For a text: who it goes to, first names'),
        amount: number('For a sum: the total so far, only the number'),
      },
    },
    run: updateTeamWork,
  },
  {
    name: 'show_news',
    description:
      'Send news or a digest (what happened today, a morning report, what you found) as a list the user can make shorter or longer with one slide. It remembers the length they like. Use it instead of a message for every digest of two to six things.',
    inputSchema: {
      type: 'object',
      required: ['items'],
      properties: {
        items: {
          type: 'array',
          description: '2 to 6, the most important first',
          items: {
            type: 'object',
            required: ['headline'],
            properties: {
              headline: text('One short sentence that says it all'),
              more: list('Up to two more sentences, the more useful one first. Each must make sense alone'),
            },
          },
        },
      },
    },
    run: showNews,
  },
  {
    name: 'show_space',
    description:
      "Show how much room is free on the user's computer, with Brok's own old films and photos to clear. Use it when the user asks about space or when something fails because the disk is full.",
    inputSchema: { type: 'object', properties: {} },
    run: showSpace,
  },
];
