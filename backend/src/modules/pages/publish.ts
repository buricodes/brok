import type { PageMaps } from '../../../../shared/pageMaps.ts';
import { db } from '../../lib/store.ts';
import * as Transcript from '../../lib/transcript.ts';
import { checkPage } from './checkPage.ts';
import { readingsOf } from './readings.ts';
import { addPage, firstSlideOf, savePages } from './repository.ts';
import { tellWindow } from './summary.ts';
import { writeVersion } from './versions.ts';
import { asOutsideContent, shorten } from './words.ts';
import type { Readings, StoredPage } from './types.ts';

const CARD = 'page-card';
const ROWS_WITH_CARD = 40;

function cardRowOf(page: StoredPage) {
  return (db.transcripts[page.agentId] || []).slice(-ROWS_WITH_CARD).findLast(row => {
    const message = row.body.message;
    return message?.type === CARD && (message.card as { id: string }).id === page.id;
  });
}

function showCard(page: StoredPage, what: unknown) {
  const row = cardRowOf(page);
  const card = {
    id: page.id,
    title: page.title,
    v: page.v,
    what: shorten(what, 160),
    at: page.at,
    look: page.look || 0,
    ...(page.deck ? { deck: page.deck, slides: page.slides, first: firstSlideOf(page) } : {}),
  };
  const message = { type: CARD, card };
  if (row) Transcript.update(page.agentId, row, { message });
  else Transcript.append(page.agentId, { kind: 'send-message', message });
}

function describeReadings(page: StoredPage, readings: Readings) {
  const lines = page.sources.map(({ name }) => {
    const reading = readings[name];
    if (reading?.error) return `${name}: could not be read: ${reading.error}`;
    return `${name}: ${JSON.stringify(reading?.value).slice(0, 700)}`;
  });
  return lines.length ? `\nWhat its sources give now: ${asOutsideContent(lines.join('\n'))}` : '';
}

async function reportOn(page: StoredPage, opening: string) {
  const readings = await readingsOf(page.id, { force: true });
  const seen = await checkPage(page);
  const deck = page.deck
    ? ` It has ${page.slides} slides in the look ${page.deck}. The user can change the look, present it, and save it as a PDF, for PowerPoint or as pictures.`
    : '';
  return opening + deck + describeReadings(page, readings) + seen;
}

export async function publishNew(page: StoredPage, content: string, maps?: PageMaps) {
  writeVersion(page, content, 'First version', maps);
  addPage(page);
  const report = await reportOn(
    page,
    `The page “${page.title}” is ready (id ${page.id}). The user sees it in the chat and can open it, so do not paste its content or code. Say in one line what it shows.`,
  );
  showCard(page, '');
  tellWindow();
  return report;
}

interface Change {
  content: string;
  what: unknown;
  usually: string;
  maps?: PageMaps;
}
export async function publishChange(page: StoredPage, { content, what, usually, maps }: Change) {
  writeVersion(page, content, what || usually, maps);
  savePages();
  tellWindow();
  const report = await reportOn(
    page,
    `“${page.title}” is updated to version ${page.v}. The user sees the change at once.`,
  );
  showCard(page, what);
  tellWindow();
  return report;
}
