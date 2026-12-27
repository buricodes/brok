import fs from 'node:fs';
import { checkSchema } from '../../../shared/checks.ts';
import * as Platform from '../../lib/platform.ts';
import { answers } from './answers.ts';
import { noteResult } from './looking.ts';
import { checkOf, stopLeftOpen } from './repository.ts';
import { leaveOut, stopCheck } from './rounds.ts';

export { use } from './engine.ts';
export { workEnded } from './rounds.ts';

async function openWork(input: unknown) {
  const { path: file, url } = checkOf(checkSchema.parse(input))?.open ?? {};
  if (file && !fs.existsSync(file)) throw new Error('The page is not in its folder any more.');
  const place = file || url;
  if (!place) throw new Error('There is nothing to open.');
  if (!(await answers({ url, file }))) return { asleep: true };
  Platform.open(place);
  return {};
}

export const OPS = {
  'check-open': openWork,
  'check-leave'(input: unknown) {
    leaveOut(checkSchema.parse(input));
    return {};
  },
  'check-stop'(input: unknown) {
    stopCheck(checkSchema.parse(input));
    return {};
  },
};

export const TOOLS = [
  {
    name: 'check_result',
    description:
      "Only while you check a teammate's work because Brok asked you to: give the result for one numbered point. The page in your browser is photographed as proof at that moment.",
    inputSchema: {
      type: 'object',
      required: ['wish', 'works', 'saw'],
      properties: {
        wish: { type: 'number', description: 'Its number in the list' },
        works: { type: 'string', enum: ['yes', 'no', 'unsure'] },
        saw: { type: 'string', description: 'One short plain sentence about what you saw' },
      },
    },
    run: noteResult,
  },
];

stopLeftOpen('Brok was closed during the check.');
