import { db } from '../../lib/store.ts';
import * as Transcript from '../../lib/transcript.ts';
import { everyPage, firstSlideOf } from './repository.ts';
import type { StoredPage } from './types.ts';

export const DEFAULT_MINUTES = 5;

export const tellWindow = () => Transcript.emitStateChanged('', ['pages']);

export const summaryOf = (page: StoredPage) => ({
  id: page.id,
  agentId: page.agentId,
  title: page.title,
  v: page.v,
  at: page.at,
  look: page.look || 0,
  createdAt: page.createdAt,
  sources: page.sources.map(source => source.name),
  every: page.every || DEFAULT_MINUTES,
  ...(page.isLight ? { isLight: true } : {}),
  versions: page.versions.slice().reverse(),
  ...(page.deck ? { deck: page.deck, slides: page.slides || 0, first: firstSlideOf(page) } : {}),
});

export const list = (agentId?: string) =>
  everyPage()
    .filter(page => db.agents[page.agentId] && (!agentId || page.agentId === agentId))
    .sort((a, b) => b.at - a.at)
    .map(summaryOf);
