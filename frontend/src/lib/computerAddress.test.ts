import { expect, test } from 'vitest';
import { computerAddress } from './computerAddress.ts';

test.each(['http://127.0.0.1:6080/vnc.html?a=1', 'http://localhost/x', 'http://[::1]:80/x', '/brok/box'])(
  "%s is a Bot's own computer",
  address => expect(computerAddress(address)).toBe(address),
);

test.each([
  undefined,
  '',
  'https://127.0.0.1/',
  'http://127.0.0.1.evil.example/',
  'http://127.0.0.1@evil.example/',
  'http://localhost:80@evil.example/',
  '//evil.example/',
  '/other',
  'javascript:alert(1)',
  'data:text/html,x',
  ' http://evil.example/http://127.0.0.1/',
])('%s is never opened as a computer', address => expect(computerAddress(address)).toBe(''));
