import fs from 'node:fs';
import path from 'node:path';
import * as Platform from '../../lib/platform.ts';
import * as Approvals from '../approvals/index.ts';
import { PICTURE_TYPES } from './pictureTypes.ts';
import { keepPicture } from './repository.ts';
import { parseIfText } from './words.ts';
import type { StoredPage } from './types.ts';

const LONGEST_PAGE = 1_500_000;
const LARGEST_PICTURE = 15e6;

function locate(agentId: string, given: unknown) {
  const workFolder = path.join(Platform.DATA, 'bots', agentId);
  const file = path.resolve(workFolder, String(given).replace(/^~(?=\/|$)/, Platform.HOME));
  const real = fs.realpathSync(file);
  if (Approvals.touchesSecret(agentId, 'Read', { file_path: real })) throw new Error('That file is private.');
  return real;
}

export function readHtml(agentId: string, { html: given, file }: { html?: unknown; file?: unknown }) {
  const html = file ? fs.readFileSync(locate(agentId, file), 'utf8') : String(given ?? '');
  if (!html.trim()) throw new Error('Pass the page as html, or a file that holds it.');
  if (html.length > LONGEST_PAGE)
    throw new Error('The page is too big. Keep it under 1.5 MB and pass pictures through images.');
  return html;
}

export function checkLength(html: string) {
  if (html.length > LONGEST_PAGE) throw new Error('The page would be too big.');
}

const picturesIn = (given: unknown) => Object.entries(parseIfText(given) as object);
export const pictureNamesIn = (given: unknown) =>
  Object.keys(parseIfText(given ?? {}) as object).map(name => name.toLowerCase());

export function addPictures(page: StoredPage, given: unknown) {
  if (!given) return;
  for (const [givenName, file] of picturesIn(given)) {
    if (!/^[\w-]{1,60}\.(png|jpe?g|webp|gif|svg)$/i.test(givenName))
      throw new Error(`Give the picture ${givenName} a simple name such as chart.png.`);
    const real = locate(page.agentId, file);
    if (!PICTURE_TYPES[path.extname(real).toLowerCase()] || fs.statSync(real).size > LARGEST_PICTURE)
      throw new Error(`${givenName} is not a picture under 15 MB.`);
    const name = givenName.toLowerCase();
    keepPicture(page.id, name, real);
    page.images = [...new Set([...(page.images || []), name])];
  }
}
