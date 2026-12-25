import { now } from '../../lib/store.ts';
import { putContent, removeContent } from './repository.ts';
import { shorten } from './words.ts';
import type { StoredPage } from './types.ts';

const KEPT_VERSIONS = 30;

export function writeVersion(page: StoredPage, content: string, what: unknown) {
  page.v = (page.v || 0) + 1;
  putContent(page, content);
  if (page.deck) page.slides = JSON.parse(content).length;
  page.at = now();
  page.versions = [...(page.versions || []), { v: page.v, at: page.at, what: shorten(what, 120) }];
  const tooMany = Math.max(0, page.versions.length - KEPT_VERSIONS);
  for (const old of page.versions.splice(0, tooMany)) removeContent(page, old.v);
}
