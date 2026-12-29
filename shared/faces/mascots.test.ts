import { expect, test } from 'vitest';
import { FACE_SHAPES, lookOf, mascotNameOf, modelOf } from './index.ts';

test('every shape a Bot can have is a mascot of its own', () => {
  expect(new Set(FACE_SHAPES.map(modelOf)).size).toBe(FACE_SHAPES.length);
  expect(new Set(FACE_SHAPES.map(mascotNameOf)).size).toBe(FACE_SHAPES.length);
});

test('a shape nobody knows still gets a mascot', () => {
  expect(modelOf('constructor')).toBe('planet');
});

test('the main Bot is the round one until the user picks something else', () => {
  expect(lookOf({ id: 'bot_1' }, 'bot_1').shape).toBe('circle');
  expect(lookOf({ id: 'bot_1', shape: 'star' }, 'bot_1').shape).toBe('star');
  expect(lookOf({ id: 'bot_1' }, 'bot_2').shape).not.toBe('circle');
});
