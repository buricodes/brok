import test from 'node:test';
import assert from 'node:assert/strict';
import { useSandbox } from '../helpers/sandbox.mjs';

useSandbox();
const { hideSecrets } = await import('../../backend/src/lib/secrets/index.ts');
const { withoutCommands } = await import('../../backend/src/lib/withoutCommands.ts');
const { allWhere, parse, textOf } = await import('../../backend/src/modules/webRead/index.ts').then(
  async web => ({
    ...web,
    ...(await import('../../backend/src/modules/webRead/nodes.ts')),
  }),
);
const { numberIn } = await import('../../backend/src/modules/watches/changes/index.ts');
const { readFeed } = await import('../../backend/src/modules/watches/reading/feed.ts');

const LONGEST_MS = 1500;
const START = '-----BEGIN PRIVATE KEY-----';
const count = tree => allWhere(tree, () => true).length;
const HARD_TEXTS = {
  'a key that goes on in written line ends': START + 'a\\n'.repeat(60_000),
  'many starts of a key': START.repeat(20_000),
  'one long hex line': '0123456789abcdef'.repeat(30_000),
  'many short prefixes': 'sk-'.repeat(80_000),
  'many token starts': 'eyJabcdefgh-'.repeat(30_000),
  'long names': 'my-long-name-'.repeat(30_000),
  'names and colons': 'a:'.repeat(150_000),
  'open quotes': 'token="'.repeat(40_000),
  'an address without an end': 'a-b.'.repeat(60_000) + '://x:y',
  'only spaces': `token${' '.repeat(300_000)}`,
};

for (const [name, text] of Object.entries(HARD_TEXTS))
  test(`hiding keys stays quick: ${name}`, () => {
    const start = Date.now();
    hideSecrets(text);
    assert.ok(Date.now() - start < LONGEST_MS, `${Date.now() - start} ms`);
  });

const HARD_PAGES = {
  'deep nesting': () => count(parse('<div>'.repeat(400_000))),
  'only open brackets': () => textOf(parse('<'.repeat(250_000))),
  'scripts without an end': () => textOf(parse('<script'.repeat(150_000))),
  'digits and spaces': () => numberIn('1 '.repeat(200_000)),
  'entries without an end': () => readFeed(`<rss>${'<item>'.repeat(80_000)}`),
  'titles without an end': () => readFeed(`<rss>${`<item>${'<title '.repeat(20_000)}</item>`.repeat(5)}`),
  'marks for a command': () => withoutCommands('!'.repeat(300_000)),
};
for (const [name, read] of Object.entries(HARD_PAGES))
  test(`reading a page stays quick: ${name}`, () => {
    const start = Date.now();
    read();
    assert.ok(Date.now() - start < LONGEST_MS, `${Date.now() - start} ms`);
  });

test('an ordinary page and feed read as before', () => {
  assert.equal(count(parse('<ul><li>one<li>two</ul><p>three')), 4);
  const feed =
    '<rss><title>News</title><item><title>A &amp; B</title><guid>1</guid></item><item><title>C</title></item></rss>';
  assert.deepEqual(
    readFeed(feed).items.map(({ key, text }) => [key, text]),
    [
      ['1', 'A & B'],
      ['C', 'C'],
    ],
  );
  assert.equal(numberIn('now £1,299.50 each'), 1299.5);
});

test('a command cannot hide behind more marks', () => {
  for (const text of ['!!!`id`', '! !`id`', '```!!! run', '!`!`id`'])
    assert.doesNotMatch(withoutCommands(text), /!\s*`|```\s*!/, text);
  assert.equal(withoutCommands('Well done! Use `ls`.'), 'Well done! Use `ls`.');
});
