import fs from 'node:fs';
import path from 'node:path';
import * as Platform from '../platform.mjs';
import * as Transcript from '../transcript.mjs';
import { db, save } from '../store.mjs';
import { downloads, freeName, safeName } from '../saves.mjs';
import * as Cards from './cards.mjs';
import * as Shoot from './shoot.mjs';

export { TOOLS, promptNote } from './tool.mjs';

const HOW = ['auto', 'ask', 'never'];

function readyFilm({ agentId, id }) {
  const film = Cards.filmOf(Transcript.find(String(agentId), String(id)));
  if (film?.status !== 'ready') throw new Error('That film is not in this chat any more.');
  if (!fs.existsSync(film.file)) throw new Error('The film was deleted from your Library.');
  return film;
}

function saveFilm(request) {
  const film = readyFilm(request);
  const copy = freeName(downloads(), safeName(film.title), 'mp4');
  fs.copyFileSync(film.file, copy);
  Platform.reveal(copy);
  return { said: `Saved to Downloads as ${path.basename(copy)}` };
}

async function openPage(request) {
  const { open } = readyFilm(request);
  if (open.path) {
    if (!fs.existsSync(open.path)) throw new Error('The page is not in its folder any more.');
    Platform.open(open.path);
    return { ok: true };
  }
  const answers = await fetch(open.url, { signal: AbortSignal.timeout(6000), redirect: 'manual' }).then(
    () => true,
    () => false,
  );
  if (!answers) return { asleep: true };
  Platform.open(open.url);
  return { ok: true };
}

export function chooseHow(agentId, how) {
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
  'film-how': ({ agentId, how }) => chooseHow(String(agentId), how),
};

export function serveFrame(response, agentId) {
  const picture = Shoot.latestFrame(String(agentId || ''));
  if (!picture) return void response.writeHead(204).end();
  response.writeHead(200, { 'content-type': 'image/jpeg', 'cache-control': 'no-store' });
  response.end(picture);
}

Cards.closeOpenCards();
Transcript.onLive((agentId, isLive) => {
  if (!isLive) Shoot.stop(agentId);
});
