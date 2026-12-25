import { askUser } from './askUser.ts';
import { catalogNames } from './catalog.ts';
import { describeTools } from './describeTools.ts';
import { useTool } from './useTool.ts';

const text = (description: string) => ({ type: 'string', description });

export const TOOLS = [
  {
    name: 'connect_app',
    description: `Ask the user to let you use one of their apps. They get a button in this chat, sign in on the app's own page, and you carry on in the same turn. Apps with a direct sign in: ${catalogNames()}. Slack, Gmail, Google Sheets, GitHub and most others work through Zapier. If you do not know which app they use, leave app out and give options and a question. Waits for their answer.`,
    inputSchema: {
      type: 'object',
      properties: {
        app: text('App name'),
        why: text(
          'One plain sentence for the user: what you will do with it, for example "To read your notes from the last two pricing calls."',
        ),
        question: text('Only without app: a short question such as "Where does your team keep its tasks?"'),
        options: {
          type: 'array',
          items: { type: 'string' },
          description: 'Only without app: up to six app names',
        },
      },
    },
    run: askUser,
  },
  {
    name: 'app_tools',
    description:
      'See the apps you may use, or what one app can do. Without app: the names of your apps. With app: everything it can do in short. With app and tools: the exact input those tools need.',
    inputSchema: {
      type: 'object',
      properties: {
        app: text('App name'),
        tools: { type: 'array', items: { type: 'string' }, description: 'Tool names to see in full' },
      },
    },
    run: describeTools,
  },
  {
    name: 'use_app',
    description:
      'Do something in one of the apps the user connected. Look up the tool and its input with app_tools first. Reading runs at once; anything that changes something asks the user first.',
    inputSchema: {
      type: 'object',
      required: ['app', 'tool'],
      properties: {
        app: text('App name'),
        tool: text('Tool name from app_tools'),
        input: { type: 'object', description: 'Input for that tool' },
      },
    },
    run: useTool,
  },
];
