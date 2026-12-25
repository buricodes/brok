import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { headersFor, LIBRARY } from '../computers/index.ts';
import { db } from '../../lib/store.ts';
import * as Platform from '../../lib/platform.ts';
import { freeName, safeName } from '../../lib/downloads.ts';
import { Tab } from '../logins/index.ts';
import * as Cards from './cards.ts';
import { Camera, shotList } from './camera.ts';
import { computerFor } from './computer.ts';
import { checkAnswer, openPlace } from './place.ts';
import { Player } from './player.ts';
import { Pointer } from './pointer.ts';
import { FilmStopped, sleep } from './words.ts';
import type { FrameEvent } from './camera.ts';
import type { Computer, FilmFailure, FilmRequest, Job, Plan, PlannedPart } from './types.ts';

interface PageEvent extends FrameEvent {
  exceptionDetails: { exception?: { description?: string }; text: string };
}
interface Playing {
  agentId: string;
  entryId: string;
  parts: PlannedPart[];
  player: Player;
  camera: Camera;
}
interface Recorded {
  computer: Computer;
  camera: Camera;
  folder: string;
  title: string;
  starts: number[];
}

const SIZE = { width: 1280, height: 800 };
const LONGEST_MS = 3 * 60_000;
const HOLD_MS = 20_000;
const STOPPED = 'You stopped it';

const running = new Map<string, Job>();
export const isFilming = (agentId: string) => running.has(agentId);
export const latestFrame = (agentId: string) => running.get(agentId)?.camera?.latest || null;
export function stop(agentId: string) {
  const job = running.get(agentId);
  if (job) job.stopped = true;
}

const encoding = (seconds: number) => (folder: string) => [
  ...['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', `${folder}/shots.txt`],
  ...['-t', seconds.toFixed(3)],
  ...['-vf', 'fps=30,scale=trunc(iw/2)*2:trunc(ih/2)*2,format=yuv420p'],
  ...['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-threads', '2', '-movflags', '+faststart'],
];

async function openWindow(port: number) {
  const version = await (
    await fetch(`http://127.0.0.1:${port}/json/version`, {
      headers: headersFor(port),
      signal: AbortSignal.timeout(8000),
    })
  ).json();
  const browser = await Tab.open(port, version, { isBrowser: true });
  const { browserContextId } = (await browser.send('Target.createBrowserContext')) as {
    browserContextId: string;
  };
  const { targetId } = (await browser.send('Target.createTarget', {
    url: 'about:blank',
    browserContextId,
  })) as {
    targetId: string;
  };
  const tab = await Tab.open(port, { webSocketDebuggerUrl: `ws://x/devtools/page/${targetId}` });
  return {
    tab,
    async close() {
      tab.close();
      await browser.send('Target.disposeBrowserContext', { browserContextId }).catch(() => {});
      browser.close();
    },
  };
}

function listen(tab: Tab, camera: Camera, pointer: Pointer) {
  const faults: string[] = [];
  tab.onEvent = (method, event: PageEvent) => {
    if (method === 'Page.screencastFrame') camera.onFrame(event);
    if (method === 'Page.domContentEventFired') pointer.show();
    if (method === 'Page.javascriptDialogOpening')
      setTimeout(() => tab.send('Page.handleJavaScriptDialog', { accept: true }).catch(() => {}), 900);
    if (method === 'Runtime.exceptionThrown') {
      const { exception, text } = event.exceptionDetails;
      faults.push(String(exception?.description || text).slice(0, 300));
    }
  };
  return faults;
}

async function prepare(tab: Tab) {
  await tab.send('Runtime.enable');
  await tab.send('Emulation.setDeviceMetricsOverride', { ...SIZE, deviceScaleFactor: 1, mobile: false });
  await tab.send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await tab.send('Page.bringToFront');
}

async function playParts({ agentId, entryId, parts, player, camera }: Playing) {
  const starts: number[] = [];
  for (const [index, part] of parts.entries()) {
    Cards.changeCard(agentId, entryId, { at: index });
    starts.push(camera.clock());
    for (const action of part.actions) {
      try {
        await player.play(action);
      } catch (error) {
        throw Object.assign(error as Error, { part: index, action });
      }
    }
  }
  await sleep(1600);
  return starts;
}

async function develop({ computer, camera, folder, title, starts }: Recorded) {
  const { shots, seconds, toFilm } = camera.timeline(starts[0]!);
  fs.writeFileSync(path.join(folder, 'shots.txt'), shotList(shots));
  const films = path.join(LIBRARY, 'films');
  fs.mkdirSync(films, { recursive: true });
  const file = freeName(films, safeName(title), 'mp4');
  await computer.encode(folder, encoding(seconds), file);
  return { file, seconds, marks: starts.map(toFilm) };
}

function keepPicture(agentId: string, picture: Buffer | null | undefined) {
  if (!picture) return '';
  const folder = path.join(Platform.DATA, 'films');
  fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
  const file = path.join(folder, `${agentId.replace(/\W/g, '')}.jpg`);
  fs.writeFileSync(file, picture);
  return file;
}

async function record(agentId: string, entryId: string, plan: Plan, request: FilmRequest, job: Job) {
  const computer = await computerFor(agentId);
  const holding = setInterval(() => computer.hold(), HOLD_MS);
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'brok-film-'));
  const cleanUp: (() => unknown)[] = [
    () => fs.rmSync(folder, { recursive: true, force: true }),
    () => clearInterval(holding),
  ];
  computer.hold();
  try {
    const place = await openPlace(computer, agentId, request);
    cleanUp.push(place.close);
    const window = await openWindow(computer.port);
    cleanUp.push(window.close);
    const { tab } = window;
    const camera = (job.camera = new Camera(tab, folder));
    const pointer = new Pointer(tab, db.agents[agentId]);
    const player = new Player({ tab, pointer, camera, requireGoing: job.requireGoing });
    job.faults = listen(tab, camera, pointer);
    await prepare(tab);
    checkAnswer((await tab.send('Page.navigate', { url: place.url })) as { errorText?: string }, place);
    await player.waitUntilLoaded();
    await sleep(700);
    await camera.start(SIZE);
    await pointer.show();
    await sleep(500);
    const starts = await playParts({ agentId, entryId, parts: plan.parts, player, camera });
    await camera.stop();
    const made = await develop({ computer, camera, folder, title: plan.title, starts });
    return { ...made, open: place.open };
  } finally {
    for (const close of cleanUp.reverse()) await Promise.resolve(close()).catch(() => {});
  }
}

export async function shoot(agentId: string, plan: Plan, request: FilmRequest) {
  if (running.has(agentId)) throw new Error('You are already filming. Wait for that film first.');
  const startedAt = Date.now();
  const job: Job = {
    requireGoing() {
      if (job.stopped) throw new FilmStopped(STOPPED, 'The user stopped the film. Do not start it again.');
      if (Date.now() - startedAt > LONGEST_MS)
        throw new FilmStopped('It took too long', 'The film took more than three minutes. Make it shorter.');
    },
  };
  running.set(agentId, job);
  const entryId = Cards.startCard(agentId, plan);
  try {
    const { file, seconds, marks, open } = await record(agentId, entryId, plan, request, job);
    const parts = plan.parts.map((part, index) => ({ title: part.title, from: marks[index]! }));
    const done = { status: 'ready' as const, file, seconds, open, parts, why: '', at: parts.length };
    Cards.changeCard(agentId, entryId, { ...done, ...SIZE });
    return { file, seconds };
  } catch (error) {
    const isKnown = error instanceof FilmStopped;
    Cards.changeCard(agentId, entryId, {
      status: 'stopped',
      why: isKnown ? error.shown : 'The film could not be made',
    });
    (error as FilmFailure).picture = keepPicture(agentId, job.camera?.latest);
    (error as FilmFailure).faults = job.faults || [];
    throw error;
  } finally {
    running.delete(agentId);
  }
}
