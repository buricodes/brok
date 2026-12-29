import test, { after, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { failure, useFakePrograms } from '../helpers/fake-programs.mjs';
import { startFakeNotch } from '../helpers/fake-notch.mjs';
import { useSandbox } from '../helpers/sandbox.mjs';

const NOTCH_PORT = 9683;
const SITE_PORT = 9684;
const SESSION = '11111111-2222-3333-4444-555555555555';
const sandbox = useSandbox({ BROK_NOTCH_URL: `http://127.0.0.1:${NOTCH_PORT}`, BROK_WATCH_LOCAL: '1' });
const home = process.env.HOME;
const programs = {};
const started = useFakePrograms(({ program, given }) => programs[path.basename(program)]?.(given));
const { Focus } = await import('../../backend/src/modules/mac/index.ts');
const run = (name, input) => Focus.TOOLS.find(tool => tool.name === name).run('brok', input);
const file = (name, text = '') => {
  const full = path.join(home, name);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, text);
  return full;
};
const steady = text =>
  text.replaceAll(home, '<home>').replace(/(screen-|\/)\d{4}-\d\d-\d\dT[^/\]]*\.jpg/g, '$1<time>.jpg');
let notch;
let site;
let front;
let pointed;

before(async () => {
  notch = await startFakeNotch(NOTCH_PORT, sandbox.folder);
  notch.answers['/focus'] = () => front;
  notch.answers['/hands'] = () => pointed;
  notch.answers['/screen'] = (given, query) => ({
    status: 200,
    headers: query.has('chosen')
      ? { 'x-shown': encodeURIComponent('Notes, on the left screen'), 'x-why': 'front' }
      : { 'x-displays': '2', 'x-display': query.get('display') || '1' },
    body: 'picture',
  });
  site = http.createServer((request, response) => {
    if (request.url === '/page') response.setHeader('content-type', 'text/html').end('<p>x</p>');
    else if (request.url === '/named')
      response.setHeader('content-disposition', 'attachment; filename="the bill.pdf"').end('bill');
    else if (request.url === '/gone') response.writeHead(404).end();
    else response.end('data');
  });
  await new Promise(resolve => site.listen(SITE_PORT, '127.0.0.1', resolve));
});
beforeEach(() => {
  front = {
    app: 'Notes',
    bundleId: 'com.apple.Notes',
    inFront: true,
    seenAt: Date.now(),
    title: 'Groceries',
  };
  pointed = { during: [] };
  started.length = 0;
});
after(() => {
  notch.stop();
  site.closeAllConnections();
  site.close();
});

test('what the user looks at is told with everything Brok can read', async () => {
  Object.assign(front, {
    url: 'https://example.com',
    tabTitle: 'Shop',
    selection: 'milk',
    text: ' all the text in the window, long enough to count ',
  });
  pointed = { during: [{ role: 'Button', label: 'Send', app: 'Notes' }] };
  assert.equal(
    await run('look_here', {}),
    [
      'App: Notes (in front right now)\nWindow: Groceries\nWeb page: https://example.com (Shop)\nSelected text:\nmilk',
      'While the user was speaking, their mouse rested on these, in order. "This", "that" and "here" most likely mean the last one:\nbutton "Send" in Notes',
      'Text in the window:\nall the text in the window, long enough to count',
    ].join('\n\n'),
  );
});

test('a window without text is shown as a picture of what they mean, and every display only when asked', async () => {
  Object.assign(front, { inFront: false, needsAccessibility: true, text: 'short' });
  const said = steady(await run('look_here', {}));
  assert.match(said, /^App: Notes \(last used 0 seconds ago, Brok is in front now\)/);
  assert.match(said, /cannot read windows until the user allows/);
  assert.match(
    said,
    /Screenshot, Notes, on the left screen \(the window they are using\):\n\[\[image:.*\]\]$/,
  );
  assert.match(
    steady(await run('look_here', { screen: 'all' })),
    /Screenshot, Display 2 of 2, where the mouse is:\n\[\[image:.*\]\]\n\nScreenshot, Display 1 of 2:\n\[\[image:/,
  );
});

test('password apps and nothing at all are answered in words', async () => {
  front = { app: 'Passwords', offLimits: true };
  assert.equal(
    await run('look_here', {}),
    'Passwords holds passwords, so Brok does not read it. Tell the user.',
  );
  assert.equal(notch.asked.at(-1).route, '/focus?text=1&max=60000');
  front = { none: true };
  assert.match(await run('look_here', {}), /^The notch app has not seen any other app/);
});

test('an open document is read whole, unless it holds secrets or is too big', async () => {
  const open = async name => {
    front.document = `file://${name}`;
    return steady(await run('look_here', {}));
  };
  assert.match(
    await open(file('notes.md', '# All of it')),
    /The whole open document, <home>\/notes\.md:\n# All of it$/,
  );
  assert.match(
    await open(file('.ssh/id_rsa', 'secret')),
    /holds passwords or keys, so Brok does not read it/,
  );
  assert.match(
    await open(file('big.txt', 'x'.repeat(2_000_001))),
    /Open file: .*big\.txt \(too big to read whole\)/,
  );
  assert.match(await open(file('film.mov', 'x')), /Open file: <home>\/film\.mov\n/);
  assert.match(await open(file('long.txt', 'x'.repeat(60_001))), /\(cut here, the document goes on\)$/);
  assert.doesNotMatch(await open(path.join(home, 'nothing.txt')), /Open file/);
  programs.textutil = ([, , , name]) => ({ out: `words of ${path.basename(name)}` });
  assert.match(await open(file('letter.docx', 'x')), /words of letter\.docx$/);
});

test('a Claude Code session in a terminal is told as a conversation', async () => {
  const folder = path.join(home, 'work/shop');
  const say = value => JSON.stringify({ timestamp: '2031-03-04T10:00:00Z', ...value });
  file(
    `.claude/projects/${folder.replace(/[^A-Za-z0-9]/g, '-')}/${SESSION}.jsonl`,
    [
      say({ type: 'summary', summary: 'Fix the shop' }),
      say({ type: 'user', message: { content: 'Fix it<system-reminder>no</system-reminder>' } }),
      say({ type: 'user', isMeta: true, message: { content: 'hidden' } }),
      say({
        type: 'assistant',
        message: {
          content: [
            { type: 'text', text: ' On it ' },
            { type: 'tool_use', name: 'Bash', input: { command: 'npm\n test' } },
          ],
        },
      }),
      say({
        type: 'user',
        message: {
          content: [
            { type: 'tool_result', is_error: true, content: 'broken' },
            { type: 'text', text: 'And now?' },
          ],
        },
      }),
      'not json',
    ].join('\n'),
  );
  Object.assign(front, { bundleId: 'com.apple.Terminal', tty: '/dev/ttys001' });
  programs.ps = () => ({
    out: `  12 ttys001  claude --resume ${SESSION}\n  13 ttys002 claude\n  14 ?? claude\n  15 ttys003 claude -p hi\n`,
  });
  programs.lsof = given => ({ out: `p1\nn${given[2] === '12' ? folder : '/tmp'}\n` });
  const said = steady(await run('look_here', {}));
  assert.match(
    said,
    /Claude Code session “Fix the shop”, started .*, last activity .*, 2 messages from the user\.\nIt began with: Fix it\n/,
  );
  assert.match(
    said,
    /\nUser: Fix it\nClaude: On it\n {2}· Bash: npm test\n {2}\(that failed: broken\)\n\nUser: And now\?\n\n\(Working folder: <home>\/work\/shop\)$/,
  );
  assert.doesNotMatch(said, /hidden/);
});

test('the note for spoken messages says where the user is', async () => {
  Object.assign(front, {
    inFront: false,
    seenAt: Date.now() - 120_000,
    selection: 'milk',
    url: 'https://example.com',
  });
  assert.equal(
    await Focus.voiceNote(),
    "[Brok system] When the user spoke they were using the app Notes, window “Groceries”, web page https://example.com (last used 2 minutes ago). They had this text selected: «milk». If they say this, here, what I'm looking at, or ask you to summarise, remember, save or download something, they mean that. Call look_here to read it in full.\n\n",
  );
  front = { none: true };
  assert.equal(await Focus.voiceNote(), '');
});

test('things are kept in the library with an entry in its list', async () => {
  const library = path.join(home, 'Brok/library');
  const first = await run('save_to_library', {
    title: 'Good Bread!',
    text: 'Flour',
    url: 'https://example.com',
    note: 'For later',
    tags: ['food'],
  });
  assert.match(first, /^Saved to the library as .*good-bread\.md\.$/);
  const second = await run('save_to_library', {
    title: 'Good bread',
    app: 'Notes',
    screenshot: true,
    tags: 'no',
  });
  assert.match(second, /good-bread-2\.md with a screenshot\.$/);
  const list = JSON.parse(fs.readFileSync(path.join(library, 'index.json'), 'utf8'));
  assert.deepEqual(
    list.map(({ collected, file: name, screenshot, ...entry }) => [
      name.replace(collected, '<day>'),
      !!screenshot,
      entry,
    ]),
    [
      [
        'saved/<day>-good-bread.md',
        false,
        {
          type: 'saved',
          title: 'Good Bread!',
          source: 'https://example.com',
          topics: ['food'],
          summary: 'For later',
        },
      ],
      [
        'saved/<day>-good-bread-2.md',
        true,
        { type: 'saved', title: 'Good bread', source: 'Notes', topics: [], summary: '' },
      ],
    ],
  );
  const page = fs.readFileSync(path.join(library, list[0].file), 'utf8').replace(/Saved: .*/, 'Saved: <now>');
  assert.equal(
    page,
    '# Good Bread!\nSource: https://example.com\nSaved: <now>\nTags: food\n\nFor later\n\n---\n\nFlour\n',
  );
  await assert.rejects(run('save_to_library', {}), /Give it a short title/);
});

test('files are downloaded under their own name and never written over', async () => {
  const from = route => run('download', { url: `http://127.0.0.1:${SITE_PORT}${route}` });
  assert.equal(steady(await from('/named')), 'Downloaded to <home>/Downloads/the bill.pdf');
  assert.equal(steady(await from('/named')), 'Downloaded to <home>/Downloads/the bill (2).pdf');
  assert.equal(steady(await from('/a.txt')), 'Downloaded to <home>/Downloads/a.txt');
  assert.match(await from('/page'), /^That address is a web page/);
  await assert.rejects(from('/gone'), /The site answered 404/);
  await assert.rejects(run('download', { url: 'nonsense' }), /not a web address/);
  const kept = await run('download', { url: `http://127.0.0.1:${SITE_PORT}/b.txt`, to: 'library' });
  assert.equal(steady(kept), 'Downloaded to <home>/Brok/library/downloads/b.txt');
});

test('videos go through yt-dlp', async () => {
  const video = file('Downloads/film.mp4');
  programs['yt-dlp'] = () => ({ out: `${video}\n` });
  assert.equal(await run('download', { url: 'https://www.youtube.com/watch?v=1' }), `Downloaded to ${video}`);
  assert.deepEqual(started.at(-1).given.slice(0, 7), [
    '--no-playlist',
    '--no-progress',
    '-f',
    'bv*+ba/b',
    '--merge-output-format',
    'mp4',
    '-o',
  ]);
  programs['yt-dlp'] = () => failure('ERROR: No video could be found');
  assert.match(
    await run('download', { url: 'https://x.com/a/status/1' }),
    /^There is no video at that address/,
  );
  await assert.rejects(
    run('download', { url: 'https://youtu.be/1' }),
    /The download failed: ERROR: No video/,
  );
});
