import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  foldersIn,
  hideInside,
  hideSecrets,
  LineHider,
  secretsNear,
  tokensIn,
} from '../../backend/src/lib/secrets/index.ts';

const HIDDEN = '[hidden by Brok]';
const LINE = 'MIIMADEUPDANBgkqhkiG9w0BAQEFAASCBKcwggSjAgEAAoIBAQC7VJTUt9Us8cKj';
const block = kind =>
  `-----BEGIN ${kind}PRIVATE KEY-----\n${`${LINE}\n`.repeat(4)}abc=\n-----END ${kind}PRIVATE KEY-----`;
const token = (start, length) => start + 'a1B2c3D4e5'.repeat(8).slice(0, length);

test('a private key is hidden whole, cut off, inside JSON, and one line at a time', () => {
  for (const kind of ['', 'RSA ', 'OPENSSH ', 'EC '])
    assert.equal(hideSecrets(`before\n${block(kind)}\nafter`), `before\n${HIDDEN}\nafter`);
  assert.equal(hideSecrets(block('').split('\n').slice(0, 4).join('\n')), HIDDEN);
  assert.equal(hideSecrets(JSON.stringify({ key: block('') })), JSON.stringify({ key: HIDDEN }));
  assert.equal(hideSecrets(`     3\t${LINE}`), `     3\t${HIDDEN}`);
});

test('keys of well known services are hidden wherever they stand', () => {
  const keys = [
    token('sk-' + 'ant-api03-', 30),
    token('sk-' + 'proj-', 30),
    token('gh' + 'p_', 36),
    token('github' + '_pat_', 50),
    token('gl' + 'pat-', 20),
    'AKIA' + 'ABCDEFGH12345678',
    token('AI' + 'za', 35),
    token('xo' + 'xb-', 24),
    token('sk' + '_live_', 24),
    token('np' + 'm_', 36),
    token('hf' + '_', 34),
    `${token('eyJ', 20)}.${token('eyJ', 20)}.${token('', 30)}`,
  ];
  for (const key of keys) {
    assert.equal(hideSecrets(`use ${key} now`), `use ${HIDDEN} now`, key.slice(0, 6));
    assert.deepEqual(tokensIn(`use ${key} now, ${key}`), [key]);
  }
});

test('a value is hidden because of its name, and the name stays', () => {
  const cases = {
    'API_KEY=hunter2pass': `API_KEY=${HIDDEN}`,
    'export DB_PASSWORD="two words here"': `export DB_PASSWORD="${HIDDEN}"`,
    'app/.env:STRIPE_SECRET=abcdef': `app/.env:STRIPE_SECRET=${HIDDEN}`,
    'const apiKey = "a1b2c3d4e5f6g7"': `const apiKey = "${HIDDEN}"`,
    '  token: abcDEF1234567890': `  token: ${HIDDEN}`,
    'password: Tr0ubadour4everyone!': `password: ${HIDDEN}`,
    '//registry.example/:_authToken=abcd1234efgh5678': `//registry.example/:_authToken=${HIDDEN}`,
    'postgres://me:s3cretpw@db.example/x': `postgres://me:${HIDDEN}@db.example/x`,
    'say \\"API_KEY=abcd1234\\" now': `say \\"API_KEY=${HIDDEN}\\" now`,
    '{\\"token\\": \\"abcd1234\\"}': `{\\"token\\": \\"${HIDDEN}\\"}`,
    'Authorization: Bearer abcdef1234567890': `Authorization: Bearer ${HIDDEN}`,
  };
  for (const [given, wanted] of Object.entries(cases)) {
    assert.equal(hideSecrets(given), wanted);
    assert.equal(hideSecrets(wanted), wanted);
  }
});

test('ordinary text and code stay as they are', () => {
  for (const text of [
    'PORT=3000\nNODE_ENV=production\nMAX_TOKENS=200000',
    'const key = process.env.API_KEY; token: string;',
    '{"nextPageToken": "CAUQAA12345678"}',
    'sk-loading-container-wrapper',
    'SSH_KEY_PATH=/work/key',
    'API_KEY=your-key-here',
    '{"key": "routine:12"}',
    "const NEEDS_KEY = 'Add a key in Settings, step 2';",
    'https://example.com:8080/a@b',
    'commit 3f2504e04f8911d39a0c0305e82c33013f2504e0',
  ])
    assert.equal(hideSecrets(text), text);
});

test('a known secret is hidden in every way it can be written', () => {
  const secret = 'zebra/99 crossing';
  for (const written of [
    secret,
    encodeURIComponent(secret),
    Buffer.from(secret).toString('base64').replace(/=+$/, ''),
  ])
    assert.equal(hideSecrets(`it is ${written}.`, [secret]), `it is ${HIDDEN}.`);
  assert.equal(hideSecrets('production', ['production']), 'production');
});

test('pictures are left alone, everything around them is cleaned', () => {
  const data = token('sk-', 40);
  assert.deepEqual(hideInside({ text: data, source: { data }, left: [1, null, data] }), {
    text: HIDDEN,
    source: { data },
    left: [1, null, HIDDEN],
  });
});

test('secrets are found in the settings files around a command', () => {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'brok-near-'));
  fs.mkdirSync(path.join(home, 'shop/src'), { recursive: true });
  fs.writeFileSync(path.join(home, 'shop/.env.local'), 'SHOP_KEY="made up 1"\nPORT=3000\nNAME_KEY=true\n');
  try {
    for (const command of ['cd shop && npm start', 'node shop/src/a.js', 'make -C shop'])
      assert.deepEqual(secretsNear(foldersIn(command, home)), ['made up 1'], command);
    assert.deepEqual(secretsNear(foldersIn('ls', home)), []);
  } finally {
    fs.rmSync(home, { recursive: true, force: true });
  }
});

test('text that arrives in pieces is hidden too', () => {
  const given = `one\nzebra99crossing b\n${block('')}\ntwo\nlast`;
  for (const size of [1, 7, 50]) {
    const hider = new LineHider(['zebra99crossing']);
    const said = given
      .match(new RegExp(`[^]{1,${size}}`, 'g'))
      .map(part => hider.add(part))
      .join('');
    assert.equal(said + hider.rest(), `one\n${HIDDEN} b\n${HIDDEN}\ntwo\nlast`);
  }
});
