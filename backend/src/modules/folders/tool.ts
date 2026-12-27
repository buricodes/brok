import fs from 'node:fs';
import * as Films from '../film/index.ts';
import { jobOf } from './jobs/current.ts';
import { addFolder, folderAt, saveFolders } from './repository.ts';
import type { PlaceToSee } from './types.ts';
import { projectAround } from './where.ts';

interface ShownWork extends PlaceToSee {
  folder?: unknown;
  title?: unknown;
}

const LONGEST_TITLE = 90;
const text = (description: string) => ({ type: 'string', description });

function showWork(agentId: string, { folder: given, title, url, file, also_ports, steps }: ShownWork) {
  const place = projectAround(String(given || file || ''));
  if (!place || !fs.existsSync(place))
    throw new Error('Pass folder: the full path of the project folder you worked in.');
  if (!url && !file) throw new Error('Pass url (where it runs) or file (the path of an .html file).');
  const actions = Array.isArray(steps) ? steps : [];
  Films.readActions(actions);
  if (url) Films.readAddress(url);
  const folder = folderAt(place) ?? addFolder(place);
  folder.seen = {
    ...(file ? { file } : { url }),
    ...(also_ports ? { also_ports } : {}),
    steps: actions,
  };
  saveFolders();
  const job = jobOf(agentId);
  job.title = String(title || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, LONGEST_TITLE);
  job.shown = folder.id;
  return 'Noted. When you finish, Brok shows the user a picture of it before and after, and another Bot may check it against what they asked for. Leave the server running. No need to explain this to the user.';
}

export const TOOLS = [
  {
    name: 'show_work',
    description:
      'After you build or change something the user can see in a browser (a web page, web app or game), call this once as your last step, before your final message. Brok then takes a picture for the user and has another Bot check it. Not for programs without a page.',
    inputSchema: {
      type: 'object',
      required: ['folder', 'title'],
      properties: {
        folder: text('Full path of the project folder'),
        title: text(
          'What is new, as one short plain sentence for the user, for example "The keynote has a stage now"',
        ),
        url: text(
          'Where it runs, for example http://localhost:5173. Start the server in the background and leave it running.',
        ),
        file: text('Instead of url: full path of an .html file'),
        also_ports: { type: 'array', items: { type: 'number' }, description: 'Other local ports it needs' },
        steps: {
          type: 'array',
          maxItems: 6,
          items: { type: 'object' },
          description:
            'Only if the first screen does not show the work: how to get there, for example [{"click":"Play"},{"wait":3}]. Also {"type":"Ada","into":"Name"}, {"press":"Enter"}, {"see":"Welcome"}.',
        },
      },
    },
    run: showWork,
  },
];
