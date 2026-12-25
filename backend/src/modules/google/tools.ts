import { listFor } from './access.ts';
import { change } from './changes/change.ts';
import { make } from './make.ts';
import { read } from './read.ts';

const text = (description: string) => ({ type: 'string', description });
export const TOOLS = [
  {
    name: 'google_files',
    description: 'The Google Sheets, Docs and Slides the user lets you use.',
    inputSchema: { type: 'object', properties: {} },
    run: (botId: string) => listFor(botId),
  },
  {
    name: 'read_google',
    description:
      'Read a Google file you may use. A sheet comes with row numbers; a document or slides as text.',
    inputSchema: {
      type: 'object',
      required: ['file'],
      properties: {
        file: text('Name, id or link'),
        range: text('Only for a sheet, such as Costs!A1:F40'),
        formulas: { type: 'boolean', description: 'Only for a sheet: show formulas instead of results' },
      },
    },
    run: read,
  },
  {
    name: 'change_google',
    description:
      'Change a Google file. Read it first. The user sees old and new side by side and says yes before it is saved, unless they let you change that file freely. Waits for their answer. Put everything that belongs together into one call.',
    inputSchema: {
      type: 'object',
      required: ['file', 'why'],
      properties: {
        file: text('Name, id or link'),
        why: text('One plain sentence for the user, such as "I would add November and correct the total."'),
        cells: {
          type: 'array',
          description: 'Only for a sheet',
          items: {
            type: 'object',
            required: ['range', 'values'],
            properties: {
              range: text('First cell, such as Costs!A9'),
              values: {
                type: 'array',
                description: 'Rows of cells. null leaves a cell as it is. Formulas start with =.',
                items: { type: 'array', items: {} },
              },
            },
          },
        },
        replace: {
          type: 'array',
          description: 'For a document or slides',
          items: {
            type: 'object',
            required: ['find', 'with'],
            properties: {
              find: text('Exact words from one paragraph that appear only once'),
              with: text('What they become'),
            },
          },
        },
        append: text('Only for a document: new text at the end'),
      },
    },
    run: change,
  },
  {
    name: 'make_google',
    description:
      "Make a new, empty Google Sheet or Doc in the user's Drive. You may change it freely afterwards.",
    inputSchema: {
      type: 'object',
      required: ['kind', 'name'],
      properties: { kind: { type: 'string', enum: ['sheet', 'doc'] }, name: text('File name') },
    },
    run: make,
  },
];
