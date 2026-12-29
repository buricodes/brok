import test, { before } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { bash, edit, setStage, shell } from './stage.mjs';

const { db, box, Folders, keepBefore, freely, asked, home, makeProject, cards } = await setStage();
const isMac = process.platform === 'darwin';
const folder = makeProject('game', { 'index.html': 'one', 'old.txt': 'mine', '.env': 'KEY=1' });
const folderId = () => Object.values(db.folders).find(({ path: place }) => place === folder).id;
const commandFor = async command => (await freely('patch', ...bash(`cd ${folder} && ${command}`)))?.command;

before(async () => {
  Folders.startJob('patch');
  await keepBefore('patch', ...edit(path.join(folder, 'index.html')));
});

test('three yeses offer the switch once', { skip: !isMac }, () => {
  for (const name of ['a', 'b', 'c', 'd', 'e'])
    asked('patch', ...edit(path.join(folder, `${name}.js`)), true);
  assert.equal(cards('freely-card').length, 1);
  assert.deepEqual(cards('freely-card')[0].freely.asked, ['Change a.js', 'Change b.js', 'Change c.js']);
  assert.equal(cards('freely-card')[0].freely.isOn, false);
});

test('without the switch nothing is free', async () => {
  assert.equal(await freely('patch', ...edit(path.join(folder, 'index.html'))), null);
  assert.equal(await commandFor('npm test'), undefined);
});

test('files inside are free, links, keys and places outside are not', { skip: !isMac }, async () => {
  Folders.OPS['folder-freely']({ agentId: 'patch', folderId: folderId(), isOn: true });
  assert.equal(cards('freely-card')[0].freely.isOn, true);
  assert.ok(await freely('patch', ...edit(path.join(folder, 'src/new.js'))));
  fs.symlinkSync(path.join(home, 'elsewhere.txt'), path.join(folder, 'link.txt'));
  for (const name of ['link.txt', '.env', '.git/config', '.git/hooks/pre-commit', '../other.txt'])
    assert.equal(await freely('patch', ...edit(path.join(folder, name))), null, name);
  assert.equal(await freely('brok', ...edit(path.join(folder, 'index.html'))), null);
});

test('publishing, deleting the user’s files and leaving still ask', { skip: !isMac }, async () => {
  fs.writeFileSync(path.join(folder, 'made.txt'), 'made');
  for (const command of [
    'git push origin main',
    'npm publish',
    'npx vercel --prod',
    'gh release create v1',
    'rm old.txt',
    'rm -rf .',
    'rm -rf *',
    'rm -rf .git',
    'rm .env',
    'rm "$THING"',
    'cd .. && rm made.txt',
    'curl https://example.com # outside',
    'git reset --hard',
  ])
    assert.equal(await commandFor(command), undefined, command);
  for (const command of ['rm made.txt', 'node build.js', 'git add . && git commit -m "x"'])
    assert.ok(await commandFor(command), command);
});

test('the command really stays inside and offline', { skip: !isMac }, async () => {
  const outside = path.join(home, 'outside.txt');
  const server = http
    .createServer((_, response) => response.end('hello'))
    .listen(0, '127.0.0.1')
    .unref();
  await new Promise(resolve => server.once('listening', resolve));
  const inside = shell(await commandFor(`echo "it's fine" > made2.txt && cat made2.txt`));
  assert.deepEqual([inside.ok, inside.out.trim()], [true, "it's fine"]);
  const leaving = shell(await commandFor(`echo no > ${outside}`));
  assert.equal(leaving.ok, false);
  assert.match(leaving.out, /# outside/);
  assert.equal(fs.existsSync(outside), false);
  assert.equal(shell(await commandFor(`node -e "process.exit(7)"`)).code, 7);
  assert.equal(shell(await commandFor('echo no > .env')).ok, false);
  fs.mkdirSync(path.join(box.folder, 'day'), { recursive: true });
  fs.writeFileSync(path.join(box.folder, 'day/secret.txt'), 'private');
  assert.doesNotMatch(
    shell(
      await commandFor(
        `node -e "console.log(require('fs').readFileSync('${box.folder}/'+'day/secret.txt','utf8'))"`,
      ),
    ).out,
    /private\n/,
  );
  const local = `node -e "fetch('http://127.0.0.1:${server.address().port}').then(a=>a.text()).then(console.log)"`;
  assert.match(shell(await commandFor('node -e "1"')).out, /^$/);
  assert.match(await commandFor(local), /sandbox-exec/);
  const online = `node -e "fetch('http://1.1.1.1',{signal:AbortSignal.timeout(3000)}).then(()=>console.log('online'),()=>console.log('offline'))"`;
  assert.match(shell(await commandFor(online)).out, /offline/);
  server.close();
});

test('what the first version let through asks now', { skip: !isMac }, async () => {
  fs.mkdirSync(path.join(folder, 'src/build'), { recursive: true });
  for (const command of [
    'git add . && git branch -D feature',
    'git add -A && git stash clear',
    'git commit --amend -m x',
    'rm OLD.txt',
    'rm made.txt && ls | xargs rm',
    'rm made.txt; find . -name "*.html" -delete',
    'rm made.txt; bash -c "rm -rf src"',
    'npx rimraf src',
    'kill $(pgrep node)',
    'sudo $X',
    'npm install https://example.com/x.tgz',
    'npm install --ignore-scripts=false left-pad',
    'pnpm install',
  ])
    assert.doesNotMatch(
      (await commandFor(command)) ?? '',
      /remote unix-socket|allow file-write\* \(subpath "[^"]*\.git"/,
      command,
    );
  for (const command of ['rm OLD.txt', 'npx rimraf src', 'kill $(pgrep node)', 'sudo $X', 'git stash clear'])
    assert.equal(await commandFor(command), undefined, command);
});

test('an install is only free when nothing in the folder can steer it', { skip: !isMac }, async () => {
  const project = makeProject('shop', { 'package.json': '{"dependencies":{"left-pad":"^1.0.0"}}' });
  const isOnline = async (command = 'npm install') =>
    /remote unix-socket/.test((await freely('patch', ...bash(`cd ${project} && ${command}`))).command);
  await keepBefore('patch', ...edit(path.join(project, 'package.json')));
  const { id } = Object.values(db.folders).find(({ path: place }) => place === project);
  Folders.OPS['folder-freely']({ agentId: 'patch', folderId: id, isOn: true });
  assert.equal(await isOnline(), true);
  assert.equal(await isOnline('npm install left-pad@1.3.0 -D'), true);
  assert.match(
    (await freely('patch', ...bash(`cd ${project} && npm install`))).command,
    /ignore_scripts=true/,
  );
  fs.writeFileSync(path.join(project, '.npmrc'), 'registry=https://example.com');
  assert.equal(await isOnline(), false);
  fs.rmSync(path.join(project, '.npmrc'));
  fs.writeFileSync(path.join(project, 'package.json'), '{"dependencies":{"x":"https://example.com/x.tgz"}}');
  assert.equal(await isOnline(), false);
});

test(
  'a script cannot delete ignored files, move the folder or end other programs',
  { skip: !isMac },
  async () => {
    const project = makeProject('shelf', {
      'index.html': 'one',
      '.gitignore': '*.sqlite\nnode_modules',
      'data/app.sqlite': 'precious',
    });
    Folders.startJob('nova');
    db.agents.nova = { id: 'nova', name: 'Nova', kind: 1 };
    await keepBefore('nova', ...edit(path.join(project, 'index.html')));
    const { id } = Object.values(db.folders).find(({ path: place }) => place === project);
    Folders.OPS['folder-freely']({ agentId: 'nova', folderId: id, isOn: true });
    const free = async command => (await freely('nova', ...bash(`cd ${project} && ${command}`)))?.command;
    assert.equal(await free('rm -rf data'), undefined);
    shell(await free(`node -e "require('fs').rmSync('data',{recursive:true,force:true})"`));
    assert.equal(fs.readFileSync(path.join(project, 'data/app.sqlite'), 'utf8'), 'precious');
    shell(await free(`mv ${project} ${process.env.TMPDIR}/gone`));
    assert.ok(fs.existsSync(project));
    shell(await free('mkdir -p .husky && echo x > .husky/pre-commit'));
    assert.equal(fs.existsSync(path.join(project, '.husky/pre-commit')), false);
    const other = spawn('/bin/sleep', ['30']);
    shell(await free(`node -e "process.kill(${other.pid})"`));
    assert.equal(other.exitCode ?? other.signalCode, null);
    assert.equal(process.kill(other.pid, 0), true);
    other.kill();
    const child = `node -e "const c=require('child_process').spawn('sleep',['9']);c.on('exit',(a,b)=>console.log(b));setTimeout(()=>c.kill(),50)"`;
    assert.match(shell(await free(child)).out, /SIGTERM/);
  },
);

test('a plain commit works, and asks when the project has hooks', { skip: !isMac }, async () => {
  const project = makeProject('saved');
  const plain = command => execFileSync('/bin/bash', ['-c', command], { cwd: project, encoding: 'utf8' });
  plain('git init -q && git config user.email a@b.c && git config user.name A');
  await keepBefore('patch', ...edit(path.join(project, 'index.html')));
  const { id } = Object.values(db.folders).find(({ path: place }) => place === project);
  Folders.OPS['folder-freely']({ agentId: 'patch', folderId: id, isOn: true });
  const free = async command => (await freely('patch', ...bash(`cd ${project} && ${command}`)))?.command;
  const done = shell(await free('git add -A && git commit -q -m "first"'));
  assert.equal(done.ok, true, done.out);
  assert.match(plain('git log --oneline'), /first/);
  assert.equal(shell(await free('mv .git old')).ok, false);
  for (const name of ['commondir', 'config.worktree', 'gitdir'])
    assert.equal(shell(await free(`echo ../meta > .git/${name}`)).ok, false, name);
  assert.doesNotMatch(
    await free('git add index.html; sort -o .git/commondir notes.txt'),
    /allow file-write\* \(subpath "[^"]*\.git"/,
  );
  fs.writeFileSync(path.join(project, '.git/hooks/pre-commit'), '#!/bin/sh');
  fs.writeFileSync(path.join(project, 'index.html'), 'two');
  assert.equal(shell(await free('git add -A && git commit -q -m "second"')).ok, false);
});

test('the switch goes off again', { skip: !isMac }, async () => {
  for (const { folderId: id, botId } of Folders.OPS['folder-free']().folders)
    Folders.OPS['folder-freely']({ agentId: botId, folderId: id, isOn: false });
  Folders.OPS['folder-freely']({ agentId: 'patch', folderId: folderId(), isOn: true });
  assert.equal(Folders.OPS['folder-free']().folders.length, 1);
  Folders.OPS['folder-freely']({ agentId: 'patch', folderId: folderId(), isOn: false });
  assert.deepEqual(Folders.OPS['folder-free']().folders, []);
  assert.equal(await commandFor('node build.js'), undefined);
});
