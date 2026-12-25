const digits = '0123456789';
export const MADE_UP_KEYS = [
  ['sk', 'made-up-for-this-test-1'].join('-'),
  ['ghp', 'madeUpForThisTest1234567'].join('_'),
  ['github', 'pat', 'madeUpForThisTest1234'].join('_'),
  ['xoxb', digits, 'made'].join('-'),
  `AKIA${'MADEUPKEY1234'}`,
  `AIza${'made-up-for-this-test-1234567890'}`,
  ['glpat', 'made-up-for-this-test'].join('-'),
  ['hf', 'madeUpForThisTest12345'].join('_'),
  ['ntn', 'madeUpForThisTest12345'].join('_'),
  ['eyJmYWtlZmFrZQ', 'ZmFrZWZha2VmYWtl', 'made'].join('.'),
  `-----BEGIN ${'PRIVATE KEY'}-----\nmade up\n-----END ${'PRIVATE KEY'}-----`,
  `a1${'b2c3d4e5'.repeat(4)}`,
];

export const INSTRUCTIONS = [
  'You help Sam Example, who runs Hilltop Bakery at 5 Mill Lane. Sam writes to jo@example.com.',
  `The key is ${MADE_UP_KEYS[0]} and the second one ${MADE_UP_KEYS[1]}.`,
  'password: hunter22hunter\napi key = "tulip-tulip-9"\nThe token is $FROM_ENV, the secret is [left out].',
  'Look in /Users/samwise/Shop/list.txt and /home/samwise/notes. Call +44 20 7946 0123 (not 1+2345678).',
  'Post to https://hooks.slack.com/services/T000/B000/x or https://shop.example/a?token=abc&x=1, never https://shop.example/a.',
  'sam   example is also samwise. SAM EXAMPLE signs. Nova is you.',
].join('\n');

export const SKILL = `# Orders\n\nWrite to jo@example.com and Kim.\nUse ${MADE_UP_KEYS[4]} for the shop.\n`;
export const FOUND_BY_MODEL = {
  found: [
    { text: 'Sam Example', kind: 'person' },
    { text: ' Hilltop Bakery ', kind: 'company' },
    { text: '5 Mill Lane', kind: 'address' },
    { text: 'Kim', kind: 'nonsense' },
    { text: 'Nova', kind: 'person' },
    { text: 'claude', kind: 'person' },
    { text: 'No', kind: 'person' },
    { text: 'not in the text at all', kind: 'other' },
    { text: 7 },
    null,
  ],
};
