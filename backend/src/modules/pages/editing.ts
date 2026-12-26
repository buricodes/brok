import { db, now, rid } from '../../lib/store.ts';
import { addPictures, checkLength, pictureNamesIn, readHtml } from './botFiles.ts';
import { isLook } from './decks/looks.ts';
import { checkSlides, editSlides, slidesAsText } from './decks/slides.ts';
import { checkPlaces, findMaps, keepPieces } from './maps.ts';
import { publishChange, publishNew } from './publish.ts';
import { countPages, needPage, readContent, readMaps, readSlides } from './repository.ts';
import { readSources } from './sources.ts';
import { DEFAULT_MINUTES } from './summary.ts';
import { parseIfText, shorten } from './words.ts';
import type {
  EditDeckRequest,
  EditPageRequest,
  NewDeckRequest,
  NewPage,
  NewPageRequest,
  StoredPage,
  TextEdit,
} from './types.ts';

const MOST_PAGES = 300;
const LONGEST_TITLE = 80;
const LONGEST_WAIT_MINUTES = 1440;

export const readTitle = (title: unknown) => shorten(title, LONGEST_TITLE);

export function needOwnPage(agentId: string, id: string) {
  const page = needPage(id);
  if (page.agentId !== agentId && agentId !== db.settings.mainAgentId)
    throw new Error('Another Bot made this page. Ask that Bot with message_bot.');
  return page;
}

function readMinutes(given: unknown) {
  const minutes = Math.round(Number(given) || DEFAULT_MINUTES);
  return Math.min(LONGEST_WAIT_MINUTES, Math.max(1, minutes));
}

function readNewTitle(agentId: string, given: unknown, kind: 'page' | 'deck') {
  if (!db.agents[agentId]) throw new Error('No such Bot');
  if (countPages() >= MOST_PAGES)
    throw new Error(`There are already ${MOST_PAGES} pages. The user has to delete some first.`);
  const title = readTitle(given);
  if (!title) throw new Error(`Give the ${kind} a title.`);
  return title;
}

const newPage = (agentId: string, title: string, more: Pick<NewPage, 'sources' | 'every' | 'deck'>) =>
  ({ id: rid('pg_'), agentId, title, createdAt: now(), versions: [], ...more }) as NewPage as StoredPage;

export async function makePage(agentId: string, request: NewPageRequest) {
  const title = readNewTitle(agentId, request.title, 'page');
  const page = newPage(agentId, title, {
    sources: readSources(request.sources),
    every: readMinutes(request.refresh_minutes),
  });
  const html = readHtml(agentId, request);
  const { maps, pieces } = await findMaps(request.maps, html);
  addPictures(page, request.images);
  keepPieces(page, pieces);
  return publishNew(page, html, maps);
}

function applyEdits(html: string, edits: TextEdit[]) {
  let edited = html;
  edits.forEach((edit, index) => {
    const find = String(edit.find ?? '');
    const found = find ? edited.split(find).length - 1 : 0;
    if (found !== 1)
      throw new Error(
        `Edit ${index + 1}: the text to find is in the page ${found} times, it must be there once. Nothing was changed.`,
      );
    edited = edited.replace(find, () => String(edit.replace ?? ''));
  });
  return edited;
}

function nameEdits(count: number) {
  if (!count) return 'Changed';
  return `${count} small ${count === 1 ? 'change' : 'changes'}`;
}

function editedHtml(agentId: string, request: EditPageRequest, edits: TextEdit[]) {
  const page = needOwnPage(agentId, request.id);
  if (page.deck) throw new Error('This is a slide deck, change it with edit_deck.');
  const start = request.html || request.file ? readHtml(agentId, request) : readContent(page);
  const html = applyEdits(start, edits);
  checkLength(html);
  const changesMore =
    request.sources || request.title || request.images || request.maps || request.refresh_minutes;
  if (html === readContent(page) && !changesMore)
    throw new Error('Nothing would change. Pass edits, html or file.');
  return { page, html };
}

export async function editPage(agentId: string, request: EditPageRequest) {
  const edits = parseIfText(request.edits ?? []) as TextEdit[];
  const sources = request.sources ? readSources(request.sources) : undefined;
  const { maps, pieces } = await findMaps(request.maps, editedHtml(agentId, request, edits).html);
  const { page, html } = editedHtml(agentId, request, edits);
  checkPlaces(maps, html);
  addPictures(page, request.images);
  keepPieces(page, pieces);
  if (request.title) page.title = readTitle(request.title);
  if (request.refresh_minutes) page.every = readMinutes(request.refresh_minutes);
  if (sources) page.sources = sources;
  return publishChange(page, {
    content: html,
    what: request.what,
    usually: nameEdits(edits.length),
    maps: { ...readMaps(page), ...maps },
  });
}

export async function makeDeck(agentId: string, request: NewDeckRequest) {
  const title = readNewTitle(agentId, request.title, 'deck');
  const slides = checkSlides(request.slides, pictureNamesIn(request.images));
  const page = newPage(agentId, title, { sources: [], deck: isLook(request.look) ? request.look : 'calm' });
  addPictures(page, request.images);
  return publishNew(page, slidesAsText(slides));
}

export async function editDeck(agentId: string, request: EditDeckRequest) {
  const page = needOwnPage(agentId, request.id);
  if (!page.deck) throw new Error('This is a page, change it with edit_page.');
  const pictures = [...(page.images || []), ...pictureNamesIn(request.images)];
  const before = readSlides(page);
  const slides = request.edits ? checkSlides(editSlides(before, request.edits), pictures) : before;
  if (!request.edits && !request.title && !request.look && !request.images)
    throw new Error('Nothing would change. Pass edits, title, look or images.');
  if (request.title) page.title = readTitle(request.title);
  if (isLook(request.look)) page.deck = request.look;
  addPictures(page, request.images);
  return publishChange(page, { content: slidesAsText(slides), what: request.what, usually: 'Changed' });
}
