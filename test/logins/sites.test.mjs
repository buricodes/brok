import test from 'node:test';
import assert from 'node:assert/strict';
import { useSandbox } from '../helpers/sandbox.mjs';

useSandbox();
delete process.env.BROK_LOGIN_LOCAL;
const { siteOf } = await import('../../backend/src/modules/logins/index.ts');

const SITES = {
  'example.com': 'example.com',
  ' example.com ': 'example.com',
  'https://www.Example.com/login?x=1': 'example.com',
  'https://a.b.example.co.uk/': 'example.co.uk',
  'https://example.com.': 'example.com',
  'https://login.example.de': 'example.de',
  'https://shop.example.com.au': 'example.com.au',
  'https://someone.github.io': 'someone.github.io',
  'https://deep.someone.github.io': 'deep.someone.github.io',
  'https://example.com:8443/x': 'example.com',
  'https://example.com@evil.test/': 'evil.test',
};
const NO_SITE = [
  '',
  'http://example.com',
  'ftp://example.com',
  'file:///etc/hosts',
  'javascript:alert(1)',
  'localhost',
  'https://localhost:3000',
  'https://127.0.0.1',
  'https://[::1]/',
  'example',
  'co.uk',
  'com.au',
  'github.io',
  'https://a..b.com',
  'two words.com',
];

test('an address belongs to the website that owns it', () => {
  for (const [address, site] of Object.entries(SITES)) assert.equal(siteOf(address), site, address);
});

test('an address where no password may go belongs to nothing', () => {
  for (const address of NO_SITE) assert.equal(siteOf(address), '', address);
});
