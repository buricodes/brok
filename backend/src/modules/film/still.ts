import type { Camera } from './camera.ts';
import { computerFor } from './computer.ts';
import { checkAnswer, openPlace } from './place.ts';
import { readActions } from './plan.ts';
import { Player } from './player.ts';
import { Pointer } from './pointer.ts';
import { openWindow, prepare } from './window.ts';
import type { FilmRequest } from './types.ts';
import { wait } from '../../lib/wait.ts';

interface StillRequest extends Pick<FilmRequest, 'url' | 'file' | 'also_ports'> {
  steps?: unknown[];
}

const SETTLES_MS = 1200;
const LONGEST_MS = 60_000;

class UnseenPointer extends Pointer {
  override draw() {
    return Promise.resolve({ value: undefined } as Awaited<ReturnType<Pointer['draw']>>);
  }
}

const noCamera = {
  whilePaused: <Answer>(work: () => Promise<Answer>) => work(),
} as unknown as Camera;

export async function takeStill(agentId: string, request: StillRequest): Promise<Buffer> {
  const computer = await computerFor(agentId);
  computer.hold();
  const place = await openPlace(computer, agentId, request);
  const cleanUp: (() => unknown)[] = [place.close];
  const endsAt = Date.now() + LONGEST_MS;
  const requireGoing = () => {
    if (Date.now() > endsAt) throw new Error('The picture took too long.');
  };
  try {
    const window = await openWindow(computer.port);
    cleanUp.push(window.close);
    const { tab } = window;
    await prepare(tab);
    checkAnswer((await tab.send('Page.navigate', { url: place.url })) as { errorText?: string }, place);
    const player = new Player({
      tab,
      pointer: new UnseenPointer(tab, undefined),
      camera: noCamera,
      requireGoing,
    });
    await player.waitUntilLoaded();
    for (const action of readActions(request.steps ?? [])) await player.play(action);
    await wait(SETTLES_MS);
    const { data } = await tab.send<{ data: string }>('Page.captureScreenshot', {
      format: 'jpeg',
      quality: 82,
    });
    return Buffer.from(data, 'base64');
  } finally {
    for (const close of cleanUp.reverse()) await Promise.resolve(close()).catch(() => {});
  }
}
