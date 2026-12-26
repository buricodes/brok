import fs from 'node:fs';
import path from 'node:path';

const COMMAND = `#!/usr/bin/env node
const fs = require('node:fs');
const path = require('node:path');
const args = process.argv.slice(3);
const file = path.join(__dirname, 'hub.json');
const hub = JSON.parse(fs.readFileSync(file, 'utf8'));
const isPut = args[0] === '--method';
const address = isPut ? args[2] : args[0];
if (hub.isDown || (address === 'user' && !hub.viewer)) process.exit(1);
if (isPut) {
  hub.merges.push(args.slice(3).filter(word => word !== '-f'));
  const isRefused = hub.refuses;
  if (!isRefused) Object.assign(hub.pull, { merged: true, state: 'closed', merged_at: '2026-01-05T11:42:00Z' });
  fs.writeFileSync(file, JSON.stringify(hub));
  process.exit(isRefused || hub.dropsAnswer ? 1 : 0);
}
const answers = [
  [/^user$/, { login: hub.viewer }],
  [/\\/files\\?/, hub.files],
  [/\\/issues\\/\\d+\\/comments/, hub.comments],
  [/\\/reviews\\?/, hub.reviews],
  [/\\/pulls\\/\\d+\\/comments/, hub.codeComments],
  [/\\/pulls\\/\\d+$/, hub.pull],
  [/^repos\\/[^/]+\\/[^/]+$/, hub.repository],
];
const found = answers.find(([pattern]) => pattern.test(address));
if (!found) process.exit(1);
const page = Number(/[?&]page=(\\d+)/.exec(address)?.[1] ?? 1);
const answer = Array.isArray(found[1]) ? found[1].slice((page - 1) * 100, page * 100) : found[1];
process.stdout.write(JSON.stringify(answer));
`;

export const startingHub = () => ({
  viewer: 'sam',
  merges: [],
  pull: {
    title: 'Prices fit on small screens',
    state: 'open',
    merged: false,
    merged_at: null,
    closed_at: null,
    draft: false,
    changed_files: 4,
    mergeable_state: 'blocked',
    head: { sha: 'abc123' },
    requested_reviewers: [{ login: 'mara' }],
    requested_teams: [],
  },
  files: [
    { filename: 'package-lock.json', patch: '@@ -1,1 +1,1 @@\n-a\n+b' },
    {
      filename: 'src/price.css',
      patch:
        '@@ -40,5 +40,6 @@\n \n .price {\n-  font-size: 32px;\n+  font-size: clamp(20px, 6vw, 32px);\n+  flex-wrap: wrap;\n }',
    },
    { filename: 'photo.png' },
    { filename: 'src/till.js', patch: '@@ -3,2 +3,3 @@\n one\n+two\n three' },
  ],
  comments: [
    {
      id: 1,
      user: { login: 'mara', avatar_url: 'https://avatars.githubusercontent.com/u/1?v=4' },
      body: 'Good. Can we keep the **old name** of the file, though?',
      created_at: '2026-01-05T11:02:00Z',
    },
    {
      id: 2,
      user: { login: 'robot', type: 'Bot' },
      body: 'Coverage 98%',
      created_at: '2026-01-05T11:03:00Z',
    },
  ],
  reviews: [],
  codeComments: [
    { id: 3, user: { login: 'sam' }, body: 'It has its old name again.', created_at: '2026-01-05T11:05:00Z' },
  ],
  repository: { allow_merge_commit: false, allow_squash_merge: true, permissions: { push: true } },
});

export function makeHub(folder) {
  const command = path.join(folder, 'gh');
  const file = path.join(folder, 'hub.json');
  fs.writeFileSync(command, COMMAND, { mode: 0o755 });
  const write = hub => fs.writeFileSync(file, JSON.stringify(hub));
  write(startingHub());
  return {
    command,
    read: () => JSON.parse(fs.readFileSync(file, 'utf8')),
    change(alter) {
      const hub = JSON.parse(fs.readFileSync(file, 'utf8'));
      alter(hub);
      write(hub);
    },
    reset: () => write(startingHub()),
  };
}
