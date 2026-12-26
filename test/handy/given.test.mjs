import test from 'node:test';
import assert from 'node:assert/strict';
import { useSandbox } from '../helpers/sandbox.mjs';

process.env.TZ = 'Europe/Zurich';
useSandbox({ BROK_PORT: '9637' });
const { momentIn, phoneIn, zoneIn } = await import('../../backend/src/modules/handy/given.ts');

test('a time from another place becomes the time here', () => {
  assert.equal(momentIn('2026-12-30T20:00'), '2026-12-30T20:00');
  assert.equal(momentIn('2026-12-30T20:00:00Z'), '2026-12-30T21:00');
  assert.equal(momentIn('2026-12-30 20:00+09:00'), '2026-12-30T12:00');
  assert.equal(momentIn('2026-12-30T19:00', zoneIn('America/New_York')), '2026-12-31T01:00');
  assert.equal(momentIn('2026-12-30T19:00', zoneIn('Moon/Base')), '2026-12-30T19:00');
  assert.equal(momentIn('2026-02-30T10:00'), undefined);
  for (const early of ['2026-12-30T20:00+09', '2026-12-30T20:00 +0900', '2026-12-30T11:00z'])
    assert.equal(momentIn(early), '2026-12-30T12:00');
  assert.equal(momentIn('2026-12-30T20:00 or so'), undefined);
  assert.equal(momentIn('soon'), undefined);
});

test('only one whole phone number can be dialled', () => {
  assert.equal(phoneIn('+44 (0)20 7946 0000').replace(/[^\d+]/g, ''), '+442079460000');
  assert.equal(phoneIn('(020) 7946 0000'), '(020) 7946 0000');
  assert.equal(phoneIn('030/123456'), '030 123456');
  assert.equal(phoneIn('+44 20 7946 0000 ext 12'), '+44 20 7946 0000');
  for (const wrong of ['044 123 45 67 / 044 765 43 21', '1234567890123456789', '....', 'tel:1'])
    assert.equal(phoneIn(wrong), undefined);
});
