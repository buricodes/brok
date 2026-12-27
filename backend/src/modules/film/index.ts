import fs from 'node:fs';
import path from 'node:path';
import * as Platform from '../../lib/platform.ts';
import * as Transcript from '../../lib/transcript.ts';
import { db, save } from '../../lib/store.ts';
import { downloads, freeName, safeName } from '../../lib/downloads.ts';
import * as Cards from './cards.ts';
import * as Shoot from './shoot.ts';
import type { ServerResponse } from 'node:http';
import type { OpenedPage, StoredFilm } from './types.ts';

interface FilmAddress {
  agentId: unknown;
  id: unknown;
}
interface ReadyFilm extends StoredFilm {
  file: string;
  open: OpenedPage;
}

export { computerFor } from './computer.ts';
export { openPlace, readAddress } from './place.ts';
export { readActions } from './plan.ts';
export { takeStill } from './still.ts';
export { TOOLS, promptNote } from './tool.ts';

const HOW = ['auto', 'ask', 'never'];

function readyFilm({ agentId, id }: FilmAddress) {
  const film = Cards.filmOf(Transcript.find(String(agentId), String(id))) as ReadyFilm | null;
  if (film?.status !== 'ready') throw new Error('That film is not in this chat any more.');
  if (!fs.existsSync(film.file)) throw new Error('The film was deleted from your Library.');
  return film;
}

function saveFilm(request: FilmAddress) {
  const film = readyFilm(request);
  const copy = freeName(downloads(), safeName(film.title), 'mp4');
  fs.copyFileSync(film.file, copy);
  Platform.reveal(copy);
  return { said: `Saved to Downloads as ${path.basename(copy)}` };
}

async function openPage(request: FilmAddress) {
  const { open } = readyFilm(request);
  if (open.path) {
    if (!fs.existsSync(open.path)) throw new Error('The page is not in its folder any more.');
    Platform.open(open.path);
    return { ok: true };
  }
  const answers = await fetch(open.url!, { signal: AbortSignal.timeout(6000), redirect: 'manual' }).then(
    () => true,
    () => false,
  );
  if (!answers) return { asleep: true };
  Platform.open(open.url!);
  return { ok: true };
}

export function chooseHow(agentId: string, how: string) {
  const agent = db.agents[agentId];
  if (!agent || !HOW.includes(how)) throw new Error('Unknown setting');
  agent.films = how === 'auto' ? undefined : how;
  agent.updatedAtMs = Date.now();
  save();
  return { how };
}

export const OPS = {
  'film-save': saveFilm,
  'film-open': openPage,
  'film-how': ({ agentId, how }: { agentId: unknown; how: string }) => chooseHow(String(agentId), how),
};

export function serveFrame(response: ServerResponse, agentId: unknown) {
  const picture = Shoot.latestFrame(String(agentId || ''));
  if (!picture) return void response.writeHead(204).end();
  response.writeHead(200, { 'content-type': 'image/jpeg', 'cache-control': 'no-store' });
  response.end(picture);
}

Cards.closeOpenCards();
Transcript.onLive((agentId, isLive) => {
  if (!isLive) Shoot.stop(agentId);
});
