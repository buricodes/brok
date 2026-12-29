import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { useSandbox } from '../helpers/sandbox.mjs';

const box = useSandbox();
const { safeGit } = await import('../../backend/src/modules/engine/claude/ownSettings.ts');
const { isHarmless } = await import('../../backend/src/modules/approvals/rules/commands.ts');

test('git started by a Bot runs nothing a folder tells it to', () => {
  const project = path.join(box.folder, 'project');
  const made = path.join(box.folder, 'ran');
  const git = (args, cwd, more = {}) =>
    spawnSync('git', args, { cwd, encoding: 'utf8', env: { ...process.env, ...more } });
  fs.mkdirSync(project);
  git(['init', '-q'], project);
  const folder = path.join(project, 'meta');
  fs.cpSync(path.join(project, '.git'), folder, { recursive: true });
  fs.writeFileSync(
    path.join(folder, 'config'),
    `[core]\n\trepositoryformatversion = 0\n\tbare = false\n\tworktree = ${project}\n\tfsmonitor = touch ${made}; true\n`,
  );
  git(['status'], folder, safeGit({}));
  assert.equal(fs.existsSync(made), false);
  git(['status'], folder);
  assert.equal(fs.existsSync(made), true, 'without it, the command does run');
  assert.equal(git(['status'], project, safeGit({})).status, 0);
});

test('settings for git that were there already are kept', () => {
  const settings = safeGit({ GIT_CONFIG_COUNT: '1' });
  assert.equal(settings.GIT_CONFIG_COUNT, '3');
  assert.equal(settings.GIT_CONFIG_KEY_1, 'safe.bareRepository');
});

test('a harmless command that writes a file is not harmless', () => {
  assert.equal(isHarmless(['sort', '-o', '~/.zshrc', 'a.txt']), false);
  assert.equal(isHarmless(['uniq', 'a.txt', '~/.zshrc']), false);
  assert.ok(isHarmless(['sort', 'a.txt']) && isHarmless(['cd', 'src']));
});
