import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { clock, openStage, Routines, stop } from './stage.mjs';

after(stop);
const { describe, nextRun, valid } = Routines;

test('only known schedules are accepted', () => {
  for (const schedule of [
    '0 9 * * *',
    '*/5 * * * 1-5',
    '@morning',
    '@webhook',
    '@email',
    '@email sam@example.com',
    '@once 2020-01-01T09:00',
    '@once 2026-03-10 09:05',
  ])
    assert.ok(valid(schedule), schedule);
  for (const schedule of [
    'daily',
    '61 9 * * *',
    '@once tomorrow',
    '@once 2026-13-40T09:00',
    '@email nobody',
    '@once 2026-03-10 9:05',
  ])
    assert.ok(!valid(schedule), schedule);
});

test('the next run is only known for times', () => {
  openStage('2026-03-10 08:00');
  assert.equal(nextRun('0 9 * * *'), clock('2026-03-10 09:00'));
  assert.equal(nextRun('0 7 * * *'), clock('2026-03-11 07:00'));
  assert.equal(nextRun('0 9 * * *', 'Asia/Tokyo'), clock('2026-03-11 00:00'));
  assert.equal(nextRun('@once 2026-03-10T09:30'), clock('2026-03-10 09:30'));
  assert.equal(nextRun('@once 2026-03-10T07:30'), undefined);
  for (const schedule of ['@morning', '@webhook', '@email', 'nonsense'])
    assert.equal(nextRun(schedule), undefined, schedule);
});

test('summer time keeps the hour of the day', () => {
  openStage('2026-03-28 12:00');
  assert.equal(nextRun('0 9 * * *'), clock('2026-03-29 09:00'));
});

test('schedules are told in plain words', () => {
  assert.equal(describe('0 9 * * *'), 'At 09:00 AM');
  assert.equal(describe('@morning'), 'When you first open your Mac each morning');
  assert.equal(describe('@webhook'), 'When its web link is called');
  assert.equal(describe('@email'), 'When new email arrives');
  assert.equal(describe('@email sam@example.com'), 'When new email arrives at sam@example.com');
  assert.equal(describe('@once 2026-03-10T09:30').replace(/\s/g, ' '), 'Once, Tue 10 Mar, 09:30');
  assert.equal(describe('nonsense'), 'nonsense');
});
