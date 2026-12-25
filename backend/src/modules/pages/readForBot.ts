import { db } from '../../lib/store.ts';
import { needOwnPage } from './editing.ts';
import { readContent } from './repository.ts';
import { list } from './summary.ts';
import { asOutsideContent } from './words.ts';
import type { PageRequest } from './types.ts';

const LONGEST_PART = 60_000;

export function readPageForBot(agentId: string, request: PageRequest & { from_line?: unknown }) {
  const page = needOwnPage(agentId, request.id);
  const firstLine = Math.max(0, (Number(request.from_line) || 1) - 1);
  const rest = readContent(page).split('\n').slice(firstLine).join('\n');
  const part = rest.slice(0, LONGEST_PART);
  const errors = (page.errors || []).filter(error => error.v === page.v).map(error => error.text);

  const about = `${page.title}, version ${page.v}, sources ${JSON.stringify(page.sources)}`;
  const reported = errors.length
    ? `\nErrors the user's window reported: ${asOutsideContent(errors.join('\n'))}`
    : '';
  const more =
    rest.length > LONGEST_PART
      ? `\n\n[There is more. Call again with from_line ${firstLine + part.split('\n').length}]`
      : '';
  return `${about}${reported}\n\n${part}${more}`;
}

export function listPagesForBot(agentId: string) {
  const pages = list(agentId === db.settings.mainAgentId ? '' : agentId);
  if (!pages.length) return 'No pages yet.';
  return pages
    .map(page => {
      const bot = db.agents[page.agentId]?.name || 'Brok';
      const changed = new Date(page.at).toLocaleString('en-GB');
      return `${page.id}: “${page.title}” by ${bot}, version ${page.v}, ${changed}`;
    })
    .join('\n');
}
