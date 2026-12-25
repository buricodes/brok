import fs from 'node:fs';
import path from 'node:path';

const EVERY_MS = 15_000;

export const timeOf = (day, clock) => {
  const [year, month, date] = day.split('-').map(Number);
  const [hour, minute] = clock.split(':').map(Number);
  return new Date(year, month - 1, date, hour, minute).getTime();
};

export const screen = (app, title = '', { on = 'Desk', share = 1, front = 1 } = {}) => [
  on,
  [[app, title, share, front]],
];

export function stretch(day, from, to, { front, screens = [], idle = 0, locked = 0, paused = false }) {
  const rows = [];
  for (let t = timeOf(day, from); t < timeOf(day, to); t += EVERY_MS)
    rows.push(paused ? { t, p: 1 } : { t, i: idle, l: locked, f: front ?? null, s: screens });
  return rows;
}

export function record(folder, day, rows) {
  fs.mkdirSync(path.join(folder, 'day'), { recursive: true });
  const lines = rows.map(row => JSON.stringify(row)).join('\n');
  fs.writeFileSync(path.join(folder, 'day', `${day}.jsonl`), `${lines}\nnot json\n`);
}

const CODE = ['Code', 'plan.ts'];
const VIDEO = ['Google Chrome', '(3) How bees sleep - YouTube - Google Chrome'];
const both = [screen('Code', 'plan.ts'), screen(...VIDEO, { on: 'Side', front: 0 })];

export const busyDay = day => [
  ...stretch(day, '09:00', '10:30', { front: CODE, screens: both }),
  ...stretch(day, '10:30', '11:00', { front: VIDEO, screens: [screen(...VIDEO)] }),
  ...stretch(day, '11:00', '11:20', { front: ['Slack', 'general'], screens: [screen('Slack', 'general')] }),
  ...stretch(day, '11:20', '11:40', { front: CODE, idle: 600, screens: [screen('Code', 'plan.ts')] }),
  ...stretch(day, '11:40', '12:00', { paused: true }),
  ...stretch(day, '12:00', '12:30', { front: VIDEO, screens: [screen(...VIDEO)] }),
  ...stretch(day, '12:30', '12:45', { front: ['zoom.us', 'Standup'], screens: [] }),
  ...stretch(day, '12:45', '13:00', { front: ['Safari', 'Prices - Tea Shop'], screens: [] }),
];

export function swaps(day, clock, count) {
  const start = timeOf(day, clock);
  const apps = [CODE, ['Slack', 'general']];
  return Array.from({ length: count }, (_, n) => ({
    t: start + n * EVERY_MS,
    i: 0,
    l: 0,
    f: apps[n % 2],
    s: [],
  }));
}
