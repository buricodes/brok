import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const { createGate, isPrivate } = createRequire(import.meta.url)('../../mascot/pages/address.cjs');
const session = {
  resolveHost: async host => {
    if (host === 'unknown.example') throw new Error('not found');
    const addresses = { 'home.example': ['93.184.216.34', '192.168.1.1'], 'shop.example': ['93.184.216.34'] };
    return { endpoints: addresses[host].map(address => ({ address })) };
  },
};
const mayOpen = createGate({ localAllowed: false });

test('addresses inside the home network are private', () => {
  for (const address of [
    '127.0.0.1',
    '10.1.2.3',
    '192.168.0.9',
    '169.254.169.254',
    '::1',
    'fd00::1',
    '::ffff:10.0.0.1',
    '::ffff:a00:1',
  ])
    assert.equal(isPrivate(address), true, address);
  for (const address of ['93.184.216.34', '2606:4700::1111', '::ffff:8.8.8.8'])
    assert.equal(isPrivate(address), false, address);
});
test('a website may be opened, the home network never', async () => {
  const allowed = {
    'https://shop.example/lamp': true,
    'https://home.example/': false,
    'http://127.0.0.1:8799/brok/app': false,
    'http://[::1]:8799/': false,
    'https://unknown.example/': true,
    'file:///etc/hosts': false,
    'javascript:alert(1)': false,
    'data:text/plain,hi': true,
    'not a link': false,
  };
  for (const [link, expected] of Object.entries(allowed))
    assert.equal(await mayOpen(session, link), expected, link);
});
