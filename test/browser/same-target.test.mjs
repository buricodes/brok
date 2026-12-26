import test from 'node:test';
import assert from 'node:assert/strict';
import { isSameTarget } from '../../backend/src/modules/browser/sameTarget.ts';

const rows = (...names) =>
  ['- list [ref=e1]:']
    .concat(
      names.flatMap((name, at) => [
        `  - listitem [ref=e${at * 10 + 2}]:`,
        `    - text: ${name}`,
        `    - generic [ref=e${at * 10 + 3}]:`,
        `      - button "Archive" [ref=e${at * 10 + 4}] [cursor=pointer]`,
      ]),
    )
    .join('\n');

test('a repeated button counts as the same only in the same row', () => {
  const before = rows('Ann', 'Ben', 'Cy');
  assert.ok(isSameTarget(before, rows('Ann', 'Ben', 'Di'), 'e14'));
  assert.ok(!isSameTarget(before, rows('Ann', 'Cy', 'Di'), 'e14'));
  assert.ok(!isSameTarget(before, rows('Ann', 'Ben'), 'e14'));
});

test('a single button stays the same while other things change', () => {
  const page = town => `- textbox "Town" [ref=e1]: ${town}\n- button "Save" [ref=e2] [cursor=pointer]`;
  assert.ok(isSameTarget(page(''), page('Porto'), 'e2'));
  assert.ok(!isSameTarget(page(''), '- button "Delete" [ref=e2]', 'e2'));
  assert.ok(!isSameTarget(page(''), '- text: gone', 'e2'));
});
