import { categoryOf } from './categories.ts';
import { memory, readRows } from './repository.ts';
import { lengthOfSample } from './segments.ts';
import { cleanTitle, siteOf } from './sites.ts';
import type { StoredRow, Video } from './types.ts';

const LONGEST_IDLE_SECONDS = 120;
const SHORTEST_VIDEO_MINUTES = 2;
const MOST_VIDEOS = 10;

const withoutSite = (title: string) =>
  title
    .split(/\s+[-–—|]\s+/)
    .slice(0, -1)
    .join(' - ')
    .replace(/^\(\d+\)\s*/, '')
    .trim();

function videoIn(row: StoredRow) {
  if (row.p || !row.f?.[1] || (row.i || 0) > LONGEST_IDLE_SECONDS) return null;
  const [app, windowTitle] = row.f;
  const site = siteOf(app, windowTitle);
  const title = categoryOf(site) === 'watch' && withoutSite(cleanTitle(windowTitle));
  return title ? { site, title } : null;
}

export function watchedVideos(day: string): Video[] {
  if (!memory().videoTitles) return [];
  const rows = readRows(day);
  const videos = new Map<string, Video>();
  for (const [index, row] of rows.entries()) {
    const video = videoIn(row);
    if (!video) continue;
    const key = `${video.site}\u0000${video.title}`;
    const minutes = videos.get(key)?.min || 0;
    videos.set(key, { ...video, min: minutes + lengthOfSample(rows, index) });
  }
  return [...videos.values()]
    .filter(video => video.min >= SHORTEST_VIDEO_MINUTES)
    .sort((one, other) => other.min - one.min)
    .slice(0, MOST_VIDEOS)
    .map(video => ({ ...video, min: Math.round(video.min) }));
}
