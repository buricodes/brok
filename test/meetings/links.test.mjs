import test from 'node:test';
import assert from 'node:assert/strict';
import { callLinkIn } from '../../backend/src/lib/callLink.ts';

test('finds the call wherever the calendar keeps it', () => {
  assert.equal(
    callLinkIn('Room 4', '', 'Come <a href="https://meet.google.com/abc-defg-hij?authuser=1">in</a>'),
    'https://meet.google.com/abc-defg-hij',
  );
  assert.equal(
    callLinkIn('https://eu01web.zoom.us/j/12345678901?pwd=a.b&amp;x=1'),
    'https://app.zoom.us/wc/12345678901/join?pwd=a.b',
  );
  const teams = 'https://teams.microsoft.com/l/meetup-join/19%3ameeting/0?context=x';
  assert.equal(callLinkIn(undefined, teams), teams);
});

test('takes nothing that only looks like a call', () => {
  for (const link of [
    'https://meet.google.com.evil.com/abc-defg-hij',
    'https://user:pass@meet.google.com/abc-defg-hij',
    'https://notzoom.us/j/12345678901',
    'https://zoom.us/profile',
    'http://meet.google.com/abc-defg-hij',
    'https://teams.microsoft.com/admin',
    'The canteen',
  ])
    assert.equal(callLinkIn(link), '', link);
});
