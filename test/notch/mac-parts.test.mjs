import test from 'node:test';
import assert from 'node:assert/strict';
import { fakeElectron } from '../helpers/fake-electron.mjs';
import { loadPart } from '../helpers/mac-app.mjs';
import { useSandbox } from '../helpers/sandbox.mjs';

const { folder } = useSandbox();
const electron = fakeElectron({ note() {}, channels: new Map(), questions: new Map() }, folder);
const part = entry => loadPart(`main/${entry}.ts`, electron);
const { styleKindFor, createKeyReader } = await part('dictation/keys');
const { isSameField } = await part('dictation/field');
const { withSnippet } = await part('dictation/dictionary');
const { takeLines, linesInside } = await part('translate/lines');
const { callInApp, callInTitles } = await part('meetings/callNames');
const { iconsOn } = await part('topbar/icons');
const { bareAddresses, draftProblem, draftSchema } = await part('mail/draft');
const { bodyText, groupChats } = await part('messages/chats');
const { createControlTap } = await part('pointing/controlTap');
const { RestingPlaces } = await part('macWork/resting');

const CONTROL = 1;
const COMMAND = 2;
const OPTION = 4;

test('the writing style follows the app and the page', () => {
  assert.equal(styleKindFor('Brave Inbox - Gmail'), 'email');
  assert.equal(styleKindFor('Slack general'), 'messages');
  assert.equal(styleKindFor('Notes Shopping'), 'other');
});
test('Option alone dictates after a moment, Control and Option give a command', () => {
  const heard = [];
  const read = createKeyReader(
    mode => heard.push(mode),
    () => heard.push('stop'),
  );
  read(OPTION, 1000);
  read(OPTION, 1240);
  read(0, 1300);
  read(OPTION | COMMAND, 2000);
  read(OPTION | COMMAND, 3000);
  assert.deepEqual(heard, []);
  read(OPTION, 4000);
  read(OPTION, 4300);
  read(OPTION | CONTROL, 4400);
  read(0, 4500);
  read(OPTION | CONTROL, 5000);
  read(OPTION, 5100);
  assert.deepEqual(heard, ['dictate', 'stop', 'command', 'stop']);
});
test('a chat box that grows is the same field, another place is not', () => {
  const box = { role: 'AXTextArea', x: 10, y: 500, w: 300, h: 40 };
  assert.ok(isSameField(box, { ...box, y: 460, h: 80 }));
  for (const other of [{ role: 'AXTextField' }, { x: 40 }, { w: 200 }, { y: 100 }])
    assert.ok(!isSameField(box, { ...box, ...other }));
});
test('a new snippet leaves the rest of the dictionary as it was', () => {
  const saved = { words: ['Brok'], snippets: { a: '1' }, learned: ['x'] };
  assert.equal(
    JSON.stringify(withSnippet(saved, 'b', '2')),
    JSON.stringify({ words: ['Brok'], snippets: { a: '1', b: '2' }, learned: ['x'] }),
  );
});
test('translating takes the newest foreign lines once, and knows who wrote them', () => {
  const window = { x: 0, y: 0, w: 1000, h: 800 };
  const line = (text, x, y) => ({ text, x, y, w: 200, h: 20 });
  const seen = new Set(['旧']);
  const conversation = {
    isFirstLook: true,
    isSeen: text => seen.has(text),
    skip: lines => lines.forEach(({ text }) => seen.add(text)),
  };
  const lines = [
    line('你好', 320, 200),
    line('hello', 320, 240),
    line('好的', 790, 280),
    line('旧', 320, 90),
  ];
  const inside = linesInside(window, [...lines, line('列表', 20, 300), line('标题', 400, 5)]);
  assert.equal(inside.length, 4);
  const found = takeLines(window, inside, conversation);
  assert.deepEqual(
    found.map(({ text, side }) => [text, side]),
    [
      ['你好', 'them'],
      ['好的', 'you'],
    ],
  );
});
test('calls are known by their app or their page', () => {
  assert.deepEqual(callInApp(['com.apple.finder', 'us.zoom.xos']), { app: 'Zoom', title: '' });
  assert.equal(callInApp(['com.apple.finder']), null);
  assert.deepEqual(callInTitles(['News', 'Meet - Planning - Brave']), {
    app: 'Google Meet',
    title: 'Planning',
    isSite: true,
  });
  assert.equal(callInTitles(['Meet - abc-defg-hij']).title, '');
});
test('only the icons of this display count, measured from its edge', () => {
  const found = {
    items: [
      { x: 90, w: 20 },
      { x: 150.4, w: 20.4, name: 'Wi-Fi' },
      { x: 298, w: 20 },
    ],
    menus: [{ x: 110, w: 30, name: 'File' }],
  };
  assert.deepEqual(iconsOn({ x: 100, width: 200 }, found), {
    items: [{ x: 50, w: 20, name: 'Wi-Fi' }],
    menus: [{ x: 10, w: 30 }],
  });
});
test('mail drafts take bare addresses and say plainly what went wrong', () => {
  assert.equal(bareAddresses('Bo <bo@x.example>, , ann@y.example'), 'bo@x.example,ann@y.example');
  assert.equal(draftProblem('12:30: execution error: No such account. (-1728)\n'), 'No such account.');
  assert.equal(draftProblem('timeout'), 'timeout');
  assert.equal(draftProblem('odd'), 'Mail could not do that.');
  const { files, send, cc } = draftSchema.parse({ from: 'a@x.example', files: ['/a', 2] });
  assert.deepEqual([files, send, cc], [['/a', '2'], undefined, '']);
});
test('messages hidden in Apple’s own format are read, short and long', () => {
  const packed = (size, text) =>
    Buffer.concat([Buffer.from('..NSString'), Buffer.alloc(5), Buffer.from(size), Buffer.from(text)]);
  const long = 'a'.repeat(300);
  assert.equal(bodyText(packed([5], 'hello and more')), 'hello');
  assert.equal(bodyText(packed([0x81, 44, 1], long + 'zz')), long);
  assert.equal(bodyText(null), '');
});
test('messages are grouped by chat, newest first, with names from the contacts', () => {
  const row = (chat, handle, text, ms, more) => ({ chat, handle, text, ms, ident: handle, ...more });
  const chats = groupChats(
    [
      row(1, 'bo@x.example', 'old', 1000),
      row(2, 'ann@y.example', 'hi \ufffc', 2000, { read: 1 }),
      row(2, 'ann@y.example', 'yes', 3000, { mine: 1 }),
      row(2, 'ann@y.example', ' ', 4000),
    ],
    new Map([['ann@y.example', 'Ann']]),
  );
  assert.deepEqual(
    chats.map(({ chat, unread, messages }) => [
      chat,
      unread,
      messages.map(({ from, text }) => `${from}: ${text}`),
    ]),
    [
      ['Ann', 0, ['Ann: hi [attachment]', 'me: yes']],
      ['bo@x.example', 1, ['bo@x.example: old']],
    ],
  );
});
test('only a short tap of Control alone picks', () => {
  const isTap = createControlTap();
  assert.deepEqual([isTap(CONTROL, 100), isTap(0, 300)], [false, true]);
  assert.deepEqual([isTap(CONTROL, 1000), isTap(0, 1700)], [false, false]);
  assert.deepEqual(
    [isTap(CONTROL, 2000), isTap(CONTROL | OPTION, 2100), isTap(0, 2200)],
    [false, false, false],
  );
});
test('what the mouse rests on counts after two looks, and never Brok itself', () => {
  const places = new RestingPlaces();
  const app = { name: 'Notes', bundleId: 'com.apple.Notes' };
  const save = { role: 'Button', label: 'Save' };
  places.look(save, app);
  assert.deepEqual(places.items, []);
  places.look(save, app);
  places.look(save, app);
  for (let looks = 0; looks < 3; looks++) places.look({ ...save, label: 'Mine', own: true }, app);
  assert.deepEqual(places.items, [{ app: 'Notes', bundleId: 'com.apple.Notes', ...save }]);
});
