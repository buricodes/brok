import type { AboutLine } from '../../../../shared/aboutYou.ts';
import { db, rid, save } from '../../lib/store.ts';

const MOST_LINES = 40;
const STARTERS = ['Name', 'Private email', 'Work email', 'Mobile', 'Birthday', 'Home'];

const onlyMain = () => (db.settings.mainAgentId ? [db.settings.mainAgentId] : []);

function firstLines(): AboutLine[] {
  return STARTERS.map(label => ({
    id: label.toLowerCase().replace(' ', '-'),
    label,
    value: label === 'Name' ? (db.settings.firstName ?? '') : '',
    bots: onlyMain(),
  }));
}

export const lines = () => db.settings.aboutYou ?? firstLines();

function keep(next: AboutLine[]) {
  db.settings.aboutYou = next;
  save();
}

function changeLine(id: string, change: (line: AboutLine) => Partial<AboutLine>) {
  const now = lines();
  if (!now.some(line => line.id === id)) throw new Error('That line is not there any more.');
  keep(now.map(line => (line.id === id ? { ...line, ...change(line) } : line)));
}

export const writeLine = (id: string, words: Partial<Pick<AboutLine, 'label' | 'value'>>) =>
  changeLine(id, () => Object.fromEntries(Object.entries(words).map(([name, text]) => [name, text.trim()])));

export const allowBot = (id: string, bot: string, isAllowed: boolean) =>
  changeLine(id, ({ bots }) => ({
    bots: [...bots.filter(known => known !== bot && db.agents[known]), ...(isAllowed ? [bot] : [])],
  }));

export function addLine(words: Partial<Pick<AboutLine, 'label' | 'value'>> = {}) {
  if (lines().length >= MOST_LINES) throw new Error(`There is room for ${MOST_LINES} lines.`);
  keep([...lines(), { id: rid('about_'), label: '', value: '', bots: onlyMain(), ...words }]);
}

export const removeLine = (id: string) => keep(lines().filter(line => line.id !== id));

export const linesFor = (agentId: string) =>
  lines().filter(({ label, value, bots }) => label && value && bots.includes(agentId));

export function valueFor(agentId: string, label: unknown) {
  const wanted = String(label ?? '')
    .trim()
    .toLowerCase();
  return linesFor(agentId).find(line => line.label.toLowerCase() === wanted)?.value;
}
