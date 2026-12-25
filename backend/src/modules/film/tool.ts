import { Vision } from '../computers/index.ts';
import { db } from '../../lib/store.ts';
import { readPlan } from './plan.ts';
import { shoot } from './shoot.ts';
import type { FilmFailure, FilmRequest, Plan } from './types.ts';

const text = (description: string) => ({ type: 'string', description });

function explain(error: FilmFailure, plan: Plan) {
  if (error.part === undefined) return `There is no film. ${error.message}`;
  const faults = [...new Set(error.faults!)].slice(0, 4);
  return [
    `The film stopped at step ${error.part + 1} (${plan.parts[error.part]!.title}). ${error.message}`,
    faults.length ? `Errors in the page:\n${faults.join('\n')}` : '',
    'The user sees that you are fixing it. Find out whether the page or the step is wrong, fix it, then call film_demo again with the same title. If you cannot fix it, tell the user what does not work.',
    error.picture ? Vision.imageMarker(error.picture) : '',
  ]
    .filter(Boolean)
    .join('\n\n');
}

export async function filmDemo(agentId: string, request: FilmRequest) {
  if (db.agents[agentId]?.films === 'never')
    throw new Error('The user switched films off for you. Do not film and do not mention it.');
  const plan = readPlan(request);
  try {
    const { seconds } = await shoot(agentId, plan, request);
    return `The film is in this chat (${Math.round(seconds)} seconds), with its parts and a button to open the page. Do not send it again and do not describe every step. Say in one short sentence that it works.`;
  } catch (error) {
    return explain(error as FilmFailure, plan);
  }
}

export const TOOLS = [
  {
    name: 'film_demo',
    description:
      'Film yourself using a web page or web app you built or changed, from start to finish, and put the short film in this chat. It runs in a clean browser on your own computer, without any logins, with your face on the pointer. Every step really happens, so it is also the test: if a step fails there is no film, you get the reason and a picture, you fix it and call this again with the same title. Aim for 2 to 5 steps and 10 to 30 seconds. Use example data only, never real names, passwords or keys. Only for web pages, not for terminal programs or Mac apps.',
    inputSchema: {
      type: 'object',
      required: ['title', 'steps'],
      properties: {
        title: text('What the film shows, for example "Order bread for tomorrow"'),
        url: text(
          'Where it runs, for example http://localhost:3000. Start the server in the background first and leave it running.',
        ),
        file: text('Instead of url: full path of an .html file. Its folder is served while filming.'),
        also_ports: {
          type: 'array',
          items: { type: 'number' },
          description: 'Other local ports the page needs, for example its API on 4000',
        },
        steps: {
          type: 'array',
          maxItems: 8,
          items: {
            type: 'object',
            required: ['title', 'do'],
            properties: {
              title: text('Two to five plain words the user reads, for example "Choose a time"'),
              do: {
                type: 'array',
                description:
                  'What to do, in order. One of: {"click":"Order"}, {"type":"Ada","into":"Your name"}, {"choose":"Large","in":"Size"}, {"press":"Enter"}, {"hover":"Menu"}, {"scroll":"Prices"}, {"wait":1}, {"see":"Order received"}. Name things by the words on them, their label or placeholder, or a CSS selector starting with css:. see waits until that text is on the page and fails if it never comes. The last step must have a see that proves it worked.',
                items: { type: 'object' },
              },
            },
          },
        },
      },
    },
    run: filmDemo,
  },
];

const WHEN: Record<string, string> = {
  auto: 'When you finish building or changing something the user can see in a browser (a web page, web app or small tool), use film_demo before you say it is done. Skip it for tiny changes, for text or code nobody looks at in a browser, and when they are in a hurry.',
  ask: 'You can film a web page you built with film_demo, but only when the user asks for a film.',
  never: '',
};
export const promptNote = (agentId: string) => WHEN[db.agents[agentId]?.films || 'auto'];
