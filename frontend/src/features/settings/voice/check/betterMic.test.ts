import { expect, test } from 'vitest';
import { betterMic } from './betterMic.ts';
import type { Device } from './sound.ts';

const mic = (name: string, kind: Device['kind'] = 'usb'): Device => ({
  name,
  kind,
  base: name,
  id: name,
  level: 50,
  isUsual: false,
  isInUse: name === 'Mac',
});
const mics = [mic('Mac', 'builtin'), mic('Yeti'), mic('Desk'), mic('Loop', 'virtual')];
const heard = (levels: Record<string, [clear: number, peak: number]>) =>
  new Map(Object.entries(levels).map(([name, [clear, peak]]) => [name, { clear, peak }]));

test('suggests a microphone that is clearly better', () => {
  expect(betterMic(heard({ Mac: [2, 0.1], Yeti: [10, 0.3] }), mics, 'Mac')).toBe('Yeti');
});

test('takes the louder one when two are about as clear', () => {
  expect(betterMic(heard({ Yeti: [10, 0.2], Desk: [8, 0.5] }), mics, 'Mac')).toBe('Desk');
});

test('leaves the person alone when the one in use is nearly as good, or nothing was heard', () => {
  expect(betterMic(heard({ Mac: [8, 0.1], Yeti: [10, 0.3] }), mics, 'Mac')).toBe('');
  expect(betterMic(heard({ Yeti: [1, 0.3] }), mics, 'Mac')).toBe('');
  expect(betterMic(new Map(), mics, 'Mac')).toBe('');
});

test('never suggests a microphone that an app made', () => {
  expect(betterMic(heard({ Loop: [30, 0.9] }), mics, 'Mac')).toBe('');
});
