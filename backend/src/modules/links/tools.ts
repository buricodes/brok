import { readLink } from './readLink.ts';

export const TOOLS = [
  {
    name: 'read_link',
    description:
      'Read the text of a public web page or link, in about a second. Use this whenever you have a link and want to know what is on it, and never start another agent just to read a page. It does not sign in, press anything or run scripts.',
    inputSchema: {
      type: 'object',
      required: ['url'],
      properties: { url: { type: 'string', description: 'The full address, starting with https://' } },
    },
    run: readLink,
  },
];
