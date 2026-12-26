import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { isFile } from '../composer.ts';
import { Things } from './Things.ts';
import { ThingShelf } from './ThingShelf.ts';

class StandInRequest {
  static last: StandInRequest;
  upload: { onprogress?: (event: object) => void } = {};
  status = 0;
  onload = () => {};
  onabort = () => {};
  open = vi.fn();
  send = vi.fn();
  abort = vi.fn(() => this.onabort());
  constructor() {
    StandInRequest.last = this;
  }
  finish(status: number) {
    this.status = status;
    this.onload();
  }
}

const onNote = vi.fn();
const answers: Record<string, object> = {
  'upload-begin': { token: 't1', url: 'http://127.0.0.1:8799/upload/t1' },
  'upload-done': { path: '/files/a.pdf' },
};
let openedBot = 'brok';
const make = () =>
  new Things({ onNote, shelf: new ThingShelf(), openedBot: () => openedBot, onAdded: vi.fn() });
const pdf = () => new File(['x'], 'a.pdf');
const started = () => vi.waitFor(() => expect(StandInRequest.last.send).toHaveBeenCalled());

beforeEach(() => {
  openedBot = 'brok';
  onNote.mockClear();
  vi.stubGlobal('XMLHttpRequest', StandInRequest);
  vi.stubGlobal('fetch', async (address: string) => Response.json(answers[address.split('/').at(-1) ?? '']));
  StandInRequest.last = new StandInRequest();
});
afterEach(() => vi.unstubAllGlobals());

test('a file shows how far it is and gets its path at the end', async () => {
  const things = make();
  const adding = things.addFiles([pdf()]);
  await started();
  StandInRequest.last.upload.onprogress?.({ lengthComputable: true, loaded: 1, total: 4 });
  expect(things.shown).toMatchObject([{ name: 'a.pdf', done: 0.25 }]);
  StandInRequest.last.finish(200);
  await adding;
  expect(things.shown).toMatchObject([{ path: '/files/a.pdf' }]);
});

test('removing a file stops its upload without a complaint', async () => {
  const things = make();
  const adding = things.addFiles([pdf()]);
  await started();
  things.remove(things.shown[0]?.id ?? 0);
  await adding;
  expect(StandInRequest.last.abort).toHaveBeenCalled();
  expect(things.shown).toEqual([]);
  expect(onNote).not.toHaveBeenCalled();
});

test('a failed upload goes away and says so', async () => {
  const things = make();
  const adding = things.addFiles([pdf()]);
  await started();
  StandInRequest.last.finish(500);
  await adding;
  expect(things.shown).toEqual([]);
  expect(onNote).toHaveBeenCalledWith('Could not add a.pdf. Try it again.');
});

test('a file is never sent to another address', async () => {
  answers['upload-begin'] = { token: 't1', url: 'https://example.com/upload/t1' };
  const things = make();
  await things.addFiles([pdf()]);
  expect(StandInRequest.last.send).not.toHaveBeenCalled();
  expect(things.shown.filter(isFile)).toEqual([]);
});

test('six quotes is the most, and the same words count once', () => {
  const things = make();
  for (const each of [1, 1, 2, 3, 4, 5, 6]) expect(things.addQuote('Nova', `words ${each}`)).toBe(true);
  expect(things.addQuote('Nova', 'words 7')).toBe(false);
  expect(things.shown).toHaveLength(6);
  expect(onNote).toHaveBeenCalledWith('6 quotes is the most for one message');
});

test('files stay with their own chat, also while they are still being added', async () => {
  answers['upload-begin'] = { token: 't1', url: 'http://127.0.0.1:8799/upload/t1' };
  const things = make();
  const adding = things.addFiles([pdf()]);
  await started();
  openedBot = 'nova';
  expect(things.shown).toEqual([]);
  StandInRequest.last.finish(200);
  await adding;
  expect(things.shown).toEqual([]);
  openedBot = 'brok';
  expect(things.shown).toMatchObject([{ path: '/files/a.pdf' }]);
});

test('files can be put in another order, and stop at the ends', () => {
  const things = make();
  const file = (id: number) => ({ id, name: `${id}.pdf`, path: `/${id}.pdf` });
  things.show([file(1), { id: 9, quote: { who: 'You', text: 'hi' } }, file(2), file(3)]);
  const order = () => things.shown.filter(isFile).map(({ id }) => id);
  things.move(3, -1);
  expect(order()).toEqual([1, 3, 2]);
  things.move(3, -1);
  things.move(3, -1);
  expect(order()).toEqual([3, 1, 2]);
  things.moveTo(3, 2);
  expect(order()).toEqual([1, 2, 3]);
  things.moveTo(3, 77);
  things.move(3, 1);
  expect(order()).toEqual([1, 2, 3]);
});
