import { isSignedIn } from './account/tokens.ts';
import { KIND_NAME } from './kinds.ts';
import { allFiles, isSignedOut } from './repository.ts';
import type { FileMode, GoogleFile } from './types.ts';

const MOST_IN_PROMPT = 20;
export const MODES: Record<FileMode, string> = {
  ask: 'the user looks at each change first',
  free: 'you may change it',
  read: 'you may only read it',
};

export const isReachable = (file: GoogleFile) => !isSignedOut(file.account) && isSignedIn(file.account);
const filesOf = (botId: string) => allFiles().filter(file => file.bots.includes(botId));
const usableFilesOf = (botId: string) => filesOf(botId).filter(file => !file.gone && isReachable(file));

function matches(files: GoogleFile[], asked: string) {
  const id = asked.match(/\/d\/([\w-]{10,})/)?.[1] || asked;
  const withId = files.filter(file => file.id === id);
  return withId.length ? withId : files.filter(file => file.name.toLowerCase() === asked.toLowerCase());
}

export function findFile(botId: string, given: unknown): GoogleFile {
  const asked = String(given || '').trim();
  const files = filesOf(botId);
  const found = matches(files, asked);
  const [file] = found;
  if (found.length > 1)
    throw new Error(
      `You may use ${found.length} files with that name. Use the id: ${found.map(({ id, kind }) => `${id} (${KIND_NAME[kind]})`).join(', ')}.`,
    );
  if (!file)
    throw new Error(
      `You may not open ${asked || 'that file'}. You have: ${files.map(({ name }) => name).join(', ') || 'no Google files yet'}. The user chooses files in Settings, Google files.`,
    );
  if (file.gone || !isReachable(file))
    throw new Error(
      'Brok cannot open that file any more. Ask the user to pick it again in Settings, Google files.',
    );
  return file;
}

export const listFor = (botId: string) =>
  usableFilesOf(botId)
    .map(({ name, kind, id, mode }) => `- ${name} (${KIND_NAME[kind]}, id ${id}): ${MODES[mode]}`)
    .join('\n') ||
  'You have no Google files yet. The user picks them in Settings, Google files, and you see only those.';

export function promptNote(botId: string) {
  const files = usableFilesOf(botId);
  if (!files.length) return '';
  const names = files.slice(0, MOST_IN_PROMPT).map(({ name }) => name);
  return `Google files you may use: ${names.join(', ')}. Use read_google and change_google for them, not the browser.`;
}
