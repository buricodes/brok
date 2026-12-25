import * as WebRead from '../webRead/index.ts';
import { parseIfText } from './words.ts';
import type { OwnSubject, Source } from './types.ts';

const MOST_SOURCES = 12;
const UNSAFE_NAMES = ['__proto__', 'constructor'];
export const OWN_SUBJECTS: OwnSubject[] = ['tasks', 'routines', 'watching', 'spending'];

interface GivenSource {
  name?: unknown;
  app?: unknown;
  tool?: unknown;
  input?: unknown;
  link?: unknown;
  brok?: unknown;
}

const isOwnSubject = (subject: unknown): subject is OwnSubject =>
  OWN_SUBJECTS.includes(subject as OwnSubject);

function readName(given: GivenSource | null, taken: Set<string>) {
  const name = String(given?.name || '');
  if (!/^[a-zA-Z][\w-]{0,39}$/.test(name) || UNSAFE_NAMES.includes(name))
    throw new Error('Each source needs a short name of letters and numbers.');
  if (taken.has(name)) throw new Error(`Two sources are called ${name}.`);
  taken.add(name);
  return name;
}

function readSource(given: GivenSource, name: string): Source {
  if (given.app)
    return {
      name,
      app: String(given.app),
      tool: String(given.tool || ''),
      input: parseIfText(given.input || {}),
    };
  if (given.link) return { name, link: WebRead.clean(given.link as string).href };
  if (isOwnSubject(given.brok)) return { name, brok: given.brok };
  throw new Error(
    `Source ${name} needs an app and tool, a link, or brok set to one of ${OWN_SUBJECTS.join(', ')}.`,
  );
}

export function readSources(given: unknown): Source[] {
  const list = parseIfText(given || []);
  if (!Array.isArray(list)) throw new Error('sources must be a list.');
  if (list.length > MOST_SOURCES) throw new Error(`A page can have up to ${MOST_SOURCES} sources.`);
  const taken = new Set<string>();
  return list.map(source => readSource(source, readName(source, taken)));
}
