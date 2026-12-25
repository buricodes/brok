import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const folder = import.meta.dirname;
const file = path.join(folder, 'offered.json');
const SITUATIONS = [
  ['darwin', 'key'],
  ['darwin', ''],
  ['linux', 'key'],
  ['linux', ''],
];

const offered = (platform, key) =>
  JSON.parse(
    execFileSync(process.execPath, ['--no-warnings', path.join(folder, 'offered.mjs'), platform, key], {
      encoding: 'utf8',
      maxBuffer: 1e8,
    }),
  );

if (process.env.RECORD) {
  const lists = SITUATIONS.map(([platform, key]) => [`${platform} ${key}`.trim(), offered(platform, key)]);
  const words = {};
  const names = {};
  for (const [situation, kinds] of lists)
    for (const [kind, tools] of Object.entries(kinds)) {
      names[`${situation} ${kind}`] = tools.map(tool => tool.name);
      for (const tool of tools) words[tool.name] ??= tool;
    }
  fs.writeFileSync(file, JSON.stringify({ names, words }, null, 2) + '\n');
}

const recorded = JSON.parse(fs.readFileSync(file, 'utf8'));
for (const [platform, key] of SITUATIONS)
  test(`the tools on ${platform} ${key ? 'with' : 'without'} a key are the same, letter by letter`, () => {
    for (const [kind, tools] of Object.entries(offered(platform, key))) {
      const expected = recorded.names[`${`${platform} ${key}`.trim()} ${kind}`].map(
        name => recorded.words[name],
      );
      assert.equal(JSON.stringify(tools), JSON.stringify(expected));
    }
  });
