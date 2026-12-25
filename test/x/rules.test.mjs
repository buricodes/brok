import test from 'node:test';
import assert from 'node:assert/strict';
import { useSandbox } from '../helpers/sandbox.mjs';

useSandbox();
const { postLength } = await import('../../backend/src/modules/x/length.ts');
const { htmlToText, parsePostLink, postLinksIn, postedAt } =
  await import('../../backend/src/modules/x/links.ts');
const { readAnswer } = await import('../../backend/src/modules/x/answer.ts');
const { firstFreeSlot, usualViews } = await import('../../backend/src/modules/x/schedule/index.ts');
const { guess, wordsToPost } = await import('../../backend/src/modules/x/convert.ts');

test('length is counted the way X counts it', () => {
  assert.equal(postLength('hello'), 5);
  assert.equal(postLength('see https://example.com/a/long/link?x=1 now'), 31);
  assert.equal(postLength('👨‍👩‍👧‍👦'), 2);
  assert.equal(postLength('日本'), 4);
});

test('only links to a post on X are accepted', () => {
  assert.equal(
    parsePostLink('https://twitter.com/kay/status/12345?s=20').url,
    'https://x.com/kay/status/12345',
  );
  for (const link of ['https://evil.com/kay/status/12345', 'https://x.com/kay', 'javascript:alert(1)', ''])
    assert.equal(parsePostLink(link), null);
  assert.equal(postLinksIn('[a](https://x.com/kay/status/12345) https://x.com/kay/status/12345').length, 1);
});

test('the age of a post comes from its number', () => {
  assert.equal(new Date(postedAt('2136122811320266855')).getUTCFullYear(), 2026);
  assert.equal(postedAt('12345'), 0);
});

test('looked up text is never decoded twice', () => {
  assert.equal(htmlToText('a &lt;b&gt;<br>c &amp;lt; <i>d</i>'), 'a <b>\nc &lt; d');
});

test('an answer nobody can read is unsure, never a success', () => {
  for (const body of [undefined, null, '', '{', '{}', 'null']) assert.equal(readAnswer(body).unsure, true);
  assert.equal(readAnswer('{"errors":[{"code":226}]}').why, 'check');
});

test('posts keep their distance from each other', () => {
  const slot = options => firstFreeSlot({ from: 1000, taken: [], gap: 100, ...options });
  assert.equal(slot({}), 1000);
  assert.equal(slot({ lastPosted: 950 }), 1050);
  assert.equal(slot({ taken: [1150, 1050] }), 1250);
  assert.equal(slot({ taken: [5000] }), 1000);
});

test('usual views need a few posts first', () => {
  assert.equal(usualViews([{ views: 10 }, { views: 20 }, { views: 30 }]), 0);
  assert.equal(usualViews([{ views: 10 }, { views: 20 }, { views: 30 }, { views: 40 }]), 30);
});

test('without a model the nearest post above the words is used', () => {
  const source =
    'Reply under https://x.com/kay/status/11111\n\nfirst\n\nAs a quote of https://x.com/sam/status/22222\n\nsecond';
  const links = postLinksIn(source);
  assert.deepEqual(guess(source, 'first', links), { kind: 'reply', link: 1, clip: null, text: null });
  assert.equal(guess(source, 'second', links).kind, 'quote');
  assert.equal(guess('just an idea', 'an idea', []).kind, 'post');
});

test('words are copied, never rewritten', () => {
  const source = 'For the reply under this: https://x.com/kay/status/11111\n\nit was chrome';
  assert.equal(wordsToPost(source, 'my words', 'other'), 'my words');
  assert.equal(wordsToPost(source, '', 'it was chrome'), 'it was chrome');
  assert.equal(wordsToPost(source, '', 'something invented'), 'it was chrome');
});
