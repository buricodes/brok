import fs from 'node:fs';
import path from 'node:path';
import type { Tab } from '../logins/index.ts';
import type { Size } from './types.ts';

interface Frame {
  name: string;
  at: number;
}
interface Shot {
  name: string;
  start: number;
  length: number;
}
interface PlacedShot extends Shot {
  filmStart: number;
}
export interface FrameEvent {
  data: string;
  sessionId: number;
}

const LONGEST_STILL = 2.2;
const MOST_FRAMES = 4000;

export class Camera {
  declare tab: Tab;
  declare folder: string;
  declare frames: Frame[];
  declare latest: Buffer | null;
  declare paused: boolean;
  declare stopped?: boolean;
  declare lost?: number;
  declare endedAt?: number;
  constructor(tab: Tab, folder: string) {
    this.tab = tab;
    this.folder = folder;
    this.frames = [];
    this.latest = null;
    this.paused = false;
  }
  start(size: Size) {
    return this.tab.send('Page.startScreencast', {
      format: 'jpeg',
      quality: 90,
      maxWidth: size.width,
      maxHeight: size.height,
      everyNthFrame: 1,
    });
  }
  onFrame({ data, sessionId }: FrameEvent) {
    this.tab.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
    if (this.paused || this.stopped) return;
    if (this.frames.length >= MOST_FRAMES) return;
    const picture = Buffer.from(data, 'base64');
    const name = `${String(this.frames.length).padStart(5, '0')}.jpg`;
    fs.writeFileSync(path.join(this.folder, name), picture);
    this.latest = picture;
    this.frames.push({ name, at: this.clock() });
  }
  clock() {
    return (performance.now() - (this.lost || 0)) / 1000;
  }
  async whilePaused<Result>(work: () => Promise<Result>) {
    const from = performance.now();
    this.paused = true;
    try {
      return await work();
    } finally {
      this.paused = false;
      this.lost = (this.lost || 0) + performance.now() - from;
    }
  }
  async stop() {
    this.endedAt = this.clock();
    this.stopped = true;
    await this.tab.send('Page.stopScreencast').catch(() => {});
  }
  timeline(from: number) {
    const first = Math.max(
      0,
      this.frames.findLastIndex(frame => frame.at <= from),
    );
    const used = this.frames.slice(first);
    const shots = used.map((frame, index): Shot => {
      const start = Math.max(frame.at, from);
      const end = used[index + 1]?.at ?? this.endedAt!;
      return { name: frame.name, start, length: Math.min(LONGEST_STILL, Math.max(0.001, end - start)) };
    });
    let total = 0;
    for (const shot of shots as PlacedShot[]) {
      shot.filmStart = total;
      total += shot.length;
    }
    const toFilm = (at: number) => {
      const shot = (shots.findLast(each => each.start <= at) || shots[0]) as PlacedShot;
      return Math.max(0, shot.filmStart + Math.min(shot.length, at - shot.start));
    };
    return { shots, seconds: total, toFilm };
  }
}

export const shotList = (shots: Pick<Shot, 'name' | 'length'>[]) =>
  [
    ...shots.map(shot => `file '${shot.name}'\nduration ${shot.length.toFixed(4)}`),
    `file '${shots.at(-1)!.name}'`,
  ].join('\n') + '\n';
