import { renderHook } from '@testing-library/react';
import { beforeEach, expect, test } from 'vitest';
import { useRememberedCount } from './useRememberedCount.ts';

beforeEach(() => localStorage.clear());

const countOf = (count?: number) => renderHook(() => useRememberedCount('rules', 3, count)).result.current;

test('shows the usual number until it knows how many there were last time', () => {
  expect(countOf()).toBe(3);
  countOf(5);
  expect(countOf()).toBe(5);
  countOf(0);
  expect(countOf()).toBe(0);
});

test('never fills the page with shapes, and ignores a broken number', () => {
  countOf(400);
  expect(countOf()).toBe(12);
  localStorage.setItem('brok.count.rules', 'many');
  expect(countOf()).toBe(3);
});
