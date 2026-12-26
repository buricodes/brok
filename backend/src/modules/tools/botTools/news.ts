import * as Updates from '../../updates/index.ts';
import type { BotTool } from '../types.ts';
import { NO_INPUT } from './schema.ts';

export const whatsNew: BotTool = {
  name: 'whats_new',
  description:
    'What is new in the Brok app: the version the user has, the newest one and its release notes. Use it when they ask what is new, what changed or whether there is an update. Tell them in a few plain lines, the most useful first.',
  inputSchema: NO_INPUT,
  run: async () => {
    const { current, latest, notes, available, error } = await Updates.check({ quiet: true });
    if (!latest)
      return `The user has Brok ${current}. The release notes could not be read${error ? ` (${error})` : ''}.`;
    const standing = available
      ? `Brok ${latest} is out. They can install it with the Update button in the sidebar.`
      : 'That is the newest version.';
    return `The user has Brok ${current}. ${standing}\n\nRelease notes of ${latest}:\n${notes || 'None written.'}`;
  },
};
