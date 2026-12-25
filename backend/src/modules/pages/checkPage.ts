import { mascotPost } from '../../lib/notchLink.ts';
import * as Platform from '../../lib/platform.ts';
import { now } from '../../lib/store.ts';
import { Vision } from '../computers/index.ts';
import { frameAddress } from './address.ts';
import { putLook, savePages } from './repository.ts';
import { asOutsideContent } from './words.ts';
import type { StoredPage } from './types.ts';

const LONGEST_ERRORS = 1500;

interface Seen {
  error?: string;
  errors: string[];
  picture?: string;
  wide?: boolean;
}

function keepLook(page: StoredPage, picture: string) {
  const file = putLook(page.id, Buffer.from(picture, 'base64'));
  page.look = now();
  savePages();
  return `\n${Vision.imageMarker(file)}`;
}

function describe(seen: Seen) {
  const errors = seen.errors.length
    ? `\nThe page has errors, fix them now with edit_page:\n${asOutsideContent(seen.errors.join('\n').slice(0, LONGEST_ERRORS))}`
    : '\nIt opened without errors.';
  const width = seen.wide
    ? '\nAt 480 px wide some of it runs off the side. Pages often open beside the chat, so fix that.'
    : '';
  return errors + width;
}

export async function checkPage(page: StoredPage) {
  if (!Platform.MAC) return '';
  try {
    const url = frameAddress(page, page.deck ? '&grid=1' : '');
    const response = await mascotPost('/page/check', { url }, { timeoutMs: 40_000 });
    const seen = (await response.json()) as Seen;
    if (seen.error) return '';
    const picture = seen.picture ? keepLook(page, seen.picture) : '';
    if (page.deck)
      return `\nHere is every slide, in order. Look for text that is cut off or too small, and fix it with edit_deck.${picture}`;
    return describe(seen) + picture;
  } catch {
    return '';
  }
}
