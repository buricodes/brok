import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { startFakeNotch } from '../helpers/fake-notch.mjs';
import { useSandbox } from '../helpers/sandbox.mjs';

const NOTCH_PORT = 9688;
const sandbox = useSandbox({ BROK_NOTCH_URL: `http://127.0.0.1:${NOTCH_PORT}` });
const { Vision } = await import('../../backend/src/modules/computers/index.ts');
const picture = path.join(sandbox.folder, 'a.png');
fs.writeFileSync(picture, 'not really a picture');
const inWords = Buffer.from('not really a picture').toString('base64');
let displays;
let notch;

before(async () => {
  notch = await startFakeNotch(NOTCH_PORT, sandbox.folder);
  notch.answers['/screen'] = (given, query) => {
    if (query.get('app') === 'Gone')
      return { status: 404, body: JSON.stringify({ error: 'Not open right now.' }) };
    if (query.has('chosen')) {
      const headers = { 'x-shown': encodeURIComponent('Slack, on the left screen'), 'x-why': 'mouse' };
      return { status: 200, headers, body: `chosen ${query.get('app')} ${query.get('place')}` };
    }
    const display = query.get('display');
    if (display === '2') return { status: 500, body: '{}' };
    const headers = { 'x-displays': String(displays), 'x-display': display ?? String(displays > 1 ? 1 : 0) };
    return { status: 200, headers, body: `display ${display}` };
  };
});
after(() => notch.stop());

test('marked pictures are taken out of a text when they exist', () => {
  const text = `Look ${Vision.imageMarker(picture)} here [[image:/not/there.png]]`;
  assert.deepEqual(Vision.splitImages(text), { text: 'Look  here', files: [picture] });
  assert.deepEqual(Vision.attachedImages(`Hi\nAttached files: ${picture}, /not/there.png, /etc/hosts`), [
    picture,
  ]);
  assert.deepEqual(Vision.attachedImages('Hi'), []);
});

test('a picture that cannot be made smaller is sent as it is', () => {
  assert.deepEqual(Vision.imageData(picture), { mediaType: 'image/png', data: inWords });
  assert.deepEqual(Vision.anthropicImage(picture).source, {
    type: 'base64',
    media_type: 'image/png',
    data: inWords,
  });
  assert.equal(Vision.openaiImage(picture).image_url.url, `data:image/png;base64,${inWords}`);
});

test('older pictures leave a history, also inside results', () => {
  const words = { type: 'text', text: 'hello' };
  const history = [
    { role: 'user', content: 'plain' },
    {
      role: 'user',
      content: [
        words,
        { type: 'image' },
        { type: 'image_url' },
        { type: 'tool_result', content: [{ type: 'image' }, words] },
      ],
    },
  ];
  Vision.stripImages(history);
  const gone = { type: 'text', text: '[an image was shown here earlier]' };
  assert.deepEqual(history[0].content, 'plain');
  assert.deepEqual(history[1].content, [words, gone, gone, { type: 'tool_result', content: [gone, words] }]);
});

test('every display is pictured, the one with the mouse first', async () => {
  displays = 4;
  const screens = await Vision.captureScreens();
  assert.deepEqual(
    screens.map(screen => screen.label),
    ['Display 2 of 4, where the mouse is', 'Display 1 of 4', 'Display 4 of 4'],
  );
  assert.equal(fs.readFileSync(screens[1].file, 'utf8'), 'display 0');
  displays = 1;
  assert.deepEqual(
    (await Vision.captureScreens()).map(screen => screen.label),
    ['The screen'],
  );
});

test('only the last thirty pictures are kept', async () => {
  let last;
  for (let count = 0; count < 32; count++) last = await Vision.captureScreen();
  const kept = fs.readdirSync(path.dirname(last)).filter(name => name.endsWith('.jpg'));
  assert.equal(kept.length, 30);
  assert.ok(kept.includes(path.basename(last)));
});

test('one picture of what they mean is enough, unless they ask for every screen', async () => {
  displays = 4;
  const body = ({ file }) => fs.readFileSync(file, 'utf8');
  const [meant, ...others] = await Vision.captureWanted();
  assert.deepEqual(
    [meant.label, body(meant)],
    ['Slack, on the left screen (where their mouse is)', 'chosen null null'],
  );
  assert.deepEqual(others, []);
  assert.equal(body((await Vision.captureWanted({ app: 'Slack' }))[0]), 'chosen Slack null');
  assert.equal(body((await Vision.captureWanted({ screen: 'left' }))[0]), 'chosen null left');
  assert.equal((await Vision.captureWanted({ screen: 'all' })).length, 3);
  await assert.rejects(Vision.captureWanted({ app: 'Gone' }), /Not open/);
});
