import { expect, test } from 'vitest';
import type { LibraryItem } from '@shared/library.ts';
import { folderNames, inFolders, isNamed, isUseful, pinnedFirst, usualWay } from './sorting.ts';

const item = (id: string, more: Partial<LibraryItem> = {}): LibraryItem => ({
  id,
  file: `/x/${id}.png`,
  kind: 'picture',
  title: id,
  name: `${id}.png`,
  bot: '',
  from: '',
  at: 0,
  v: 1,
  size: 1,
  len: 0,
  ...more,
});
const inDir = (dir: string, amount: number) =>
  Array.from({ length: amount }, (_, place) => item(`${dir}${place}`, { dir }));

test('a folder with a single file goes to the other folders, which come last', () => {
  const items = [...inDir('Lonely', 1), ...inDir('Reports', 2), ...inDir('Clips', 3)];
  const folders = inFolders(items, folderNames(items, 'dir'));
  expect(folders.map(folder => folder.name)).toEqual(['Clips', 'Reports', 'Other folders']);
});

test('folders are only offered when there are at least two', () => {
  expect(isUseful(inDir('Reports', 5), 'dir')).toBe(false);
  expect(isUseful([...inDir('Reports', 2), ...inDir('Clips', 2)], 'dir')).toBe(true);
  expect(isUseful([], '')).toBe(true);
});

test('files set aside do not make a folder', () => {
  const aside = inDir('Clips', 4).map(one => ({ ...one, aside: true }));
  expect(isUseful([...inDir('Reports', 2), ...aside], 'dir')).toBe(false);
});

test('a small library starts without folders, a large one with them', () => {
  const few = [...inDir('Reports', 2), ...inDir('Clips', 2)];
  expect(usualWay(few)).toBe('');
  expect(usualWay([...inDir('Reports', 30), ...inDir('Clips', 30)])).toBe('dir');
});

test('search needs every word, and does not mind accents or capitals', () => {
  const bots = [{ id: 'nova', name: 'Nova', shape: '', color: '' }];
  const menu = item('Café menu', { bot: 'nova' });
  expect(isNamed(menu, 'cafe NOVA', bots)).toBe(true);
  expect(isNamed(menu, 'cafe price', bots)).toBe(false);
});

test('pinned files come first, the newest pin at the top', () => {
  const sorted = pinnedFirst([item('a'), item('b'), item('c')], ['c', 'b']);
  expect(sorted.map(one => one.id)).toEqual(['c', 'b', 'a']);
});
