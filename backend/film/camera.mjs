import fs from 'node:fs';
import path from 'node:path';

const LONGEST_STILL = 2.2;
const MOST_FRAMES = 4000;

export class Camera {
  constructor(tab, folder) {
    this.tab = tab;
    this.folder = folder;
    this.frames = [];
    this.latest = null;
    this.paused = false;
  }
  start(size) {
    return this.tab.send('Page.startScreencast', {
      format: 'jpeg',
      quality: 90,
      maxWidth: size.width,
      maxHeight: size.height,
      everyNthFrame: 1,
    });
  }
  onFrame({ data, sessionId }) {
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
  async whilePaused(work) {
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
  timeline(from) {
    const first = Math.max(
      0,
      this.frames.findLastIndex(frame => frame.at <= from),
    );
    const used = this.frames.slice(first);
    const shots = used.map((frame, index) => {
      const start = Math.max(frame.at, from);
      const end = used[index + 1]?.at ?? this.endedAt;
      return { name: frame.name, start, length: Math.min(LONGEST_STILL, Math.max(0.001, end - start)) };
    });
    let total = 0;
    for (const shot of shots) {
      shot.filmStart = total;
      total += shot.length;
    }
    const toFilm = at => {
      const shot = shots.findLast(each => each.start <= at) || shots[0];
      return Math.max(0, shot.filmStart + Math.min(shot.length, at - shot.start));
    };
    return { shots, seconds: total, toFilm };
  }
}

export const shotList = shots =>
  [
    ...shots.map(shot => `file '${shot.name}'\nduration ${shot.length.toFixed(4)}`),
    `file '${shots.at(-1).name}'`,
  ].join('\n') + '\n';
