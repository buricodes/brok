import { saveScript } from './saveScript.ts';

export const TOOLS = [
  {
    name: 'save_fetch_script',
    description:
      'Hand over the Python script that fetches the pages of one of your routines without AI. Only when Brok asked you to write or repair one. It runs at once on your computer and tells you what it found.',
    inputSchema: {
      type: 'object',
      required: ['routine_id', 'script'],
      properties: {
        routine_id: { type: 'string' },
        script: { type: 'string', description: 'The whole Python 3 script' },
      },
    },
    run: saveScript,
  },
];
