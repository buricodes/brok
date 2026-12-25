import { expect, test } from 'vitest';
import { safeAddress } from './safeAddress.ts';

test.each([
  'https://example.com/a.png',
  'http://example.com/a.png',
  '/brok/day/icon?k=X',
  'data:image/png;base64,AA',
])('%s may be shown', address => {
  expect(safeAddress(address)).toBe(address);
});

test.each([
  'javascript:alert(1)',
  'data:text/html,<script>',
  '//example.com/a.png',
  ' https://example.com',
  'file:///a',
  '',
])('"%s" is left out', address => {
  expect(safeAddress(address)).toBe('');
});
