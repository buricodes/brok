import test from 'node:test';
import assert from 'node:assert/strict';
import { useSandbox } from '../helpers/sandbox.mjs';

useSandbox();
const { gets } = await import('../../backend/src/modules/logins/routes.ts');

async function visit(address, query) {
  const page = { status: 0, headers: {}, html: '' };
  const res = {
    writeHead: (status, headers) => Object.assign(page, { status, headers }),
    end: html => (page.html = html),
  };
  await gets[address]({ query: new URLSearchParams(query), res });
  return page;
}

test('both pages after a sign in are plain, sealed and never kept', async () => {
  assert.deepEqual(Object.keys(gets), ['/brok/apps/back', '/brok/google/back']);
  for (const address of Object.keys(gets)) {
    const { status, headers, html } = await visit(address, {
      error: '<script>alert(1)</script>',
      state: 'x',
    });
    assert.equal(status, 200);
    assert.deepEqual(headers, {
      'content-type': 'text/html; charset=utf-8',
      'cache-control': 'no-store',
      'referrer-policy': 'no-referrer',
      'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'",
    });
    assert.doesNotMatch(html, /<script|%STATE%|%TITLE%|%TEXT%/);
  }
});
