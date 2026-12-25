import { KNOWN_NAMES } from './categories.ts';

export const BROWSERS =
  /^(Google Chrome|Brave Browser|Safari|Arc|Firefox|Microsoft Edge|Dia|Comet|Opera|Vivaldi|Orion|Zen)$/;
const BROWSER_TAIL =
  /\s+[-–—]\s+(Google Chrome|Brave|Safari|Arc|Mozilla Firefox|Microsoft​? Edge|Opera|Vivaldi|Orion|Zen Browser)$/;
const STATUS_TAIL =
  /(\s+[-–—]\s+(Audio playing|Audio muted|Camera or microphone recording|Camera recording|Microphone recording|Sharing screen|Network error|Bluetooth device connected|Using Bluetooth|Picture in picture))+$/i;
export const AUDIO = /[-–—]\s+Audio playing|\s🔊$/i;
const SOUND_MARK = /\s*🔊$/;
export const PRIVATE = /\b(Private Browsing|Incognito|Private Window)\b/i;
const RENAME: Record<string, string> = {
  Code: 'VS Code',
  'zoom.us': 'Zoom',
  iTerm2: 'iTerm',
  'Brave Browser': 'Brave',
};
const LONGEST_SITE_NAME = 28;
const SHORTEST_CLEAR_NAME = 4;
const CLEAR_NAMES = KNOWN_NAMES.filter(name => name.length >= SHORTEST_CLEAR_NAME);

export const cleanTitle = (title: string | undefined) =>
  String(title || '')
    .replace(SOUND_MARK, '')
    .replace(BROWSER_TAIL, '')
    .replace(STATUS_TAIL, '')
    .trim();

const looksLikeSite = (name: string) =>
  !!name && name.length <= LONGEST_SITE_NAME && !/[@()]/.test(name) && !/^\d/.test(name);

function lastPartOf(title: string) {
  const parts = title
    .split(/\s+[-–—|·•]\s+/)
    .map(part => part.trim())
    .filter(Boolean);
  const last = parts.length > 1 ? parts[parts.length - 1]! : '';
  return last.replace(/^\(\d+\)\s*/, '');
}

export function siteOf(app: string, title: string | undefined): string {
  if (!BROWSERS.test(app || '')) return RENAME[app] || app || '';
  const clean = cleanTitle(title);
  if (/^DevTools\s+[-–—]\s/.test(clean)) return 'DevTools';
  if (/ \/ X$/.test(clean)) return 'X';
  const site = lastPartOf(clean);
  if (looksLikeSite(site)) return site;
  const inTitle = CLEAR_NAMES.find(name => clean.toLowerCase().includes(name.toLowerCase()));
  return inTitle || RENAME[app] || app;
}
