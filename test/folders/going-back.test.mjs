import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { edit, setStage, shell, until } from './stage.mjs';

const { db, Folders, keepBefore, where, home, makeProject, cards } = await setStage();
const DONE = { worked: true, isHidden: false };
const told = [];
Folders.setTell((id, text) => told.push([id, text]));

let count = 0;
let folder;
const file = name => path.join(folder, name);
const read = name => fs.readFileSync(file(name), 'utf8');
const lastCard = () => cards('work-card').at(-1)?.work;

async function job(change, end = DONE) {
  Folders.startJob('patch');
  await keepBefore('patch', ...edit(file('index.html')));
  change();
  await Folders.finishJob('patch', end);
}
const go = (lookId, isSure) =>
  Folders.OPS['folder-go']({ agentId: 'patch', folderId: lastCard().folderId, lookId, isSure });

beforeEach(() => {
  folder = makeProject(`game${++count}`);
  db.transcripts.patch = [];
  told.length = 0;
});

test('a job leaves one card, and undo puts every file back', async () => {
  await job(() => {
    fs.writeFileSync(file('index.html'), 'two');
    fs.writeFileSync(file('new.js'), 'new');
    fs.rmSync(file('notes.txt'));
  });
  const card = await until(lastCard);
  assert.equal(cards('work-card').length, 1);
  assert.equal(card.files, 3);
  await go(card.before);
  assert.equal(read('index.html'), 'one');
  assert.equal(read('notes.txt'), 'mine');
  assert.equal(fs.existsSync(file('new.js')), false);
  assert.equal(lastCard().isUndone, true);
  assert.match(told[0][1], /back to how it was/);
  await go(card.after);
  assert.equal(read('index.html'), 'two');
  assert.equal(read('new.js'), 'new');
  assert.equal(lastCard().isUndone, false);
});

test('what the user changed since then is asked about and kept', async () => {
  await job(() => fs.writeFileSync(file('index.html'), 'two'));
  const card = await until(lastCard);
  fs.writeFileSync(file('index.html'), 'by hand');
  assert.match((await go(card.before)).needsYes, /yourself/);
  assert.equal(read('index.html'), 'by hand');
  await go(card.before, true);
  assert.equal(read('index.html'), 'one');
  const { looks } = Folders.OPS['folder-looks']({ agentId: 'patch', folderId: card.folderId });
  const own = looks.find(({ title }) => title === 'Your own changes');
  await go(own.id);
  assert.equal(read('index.html'), 'by hand');
});

test('the project’s own git, ignored files and secrets are never touched', async () => {
  fs.writeFileSync(file('.gitignore'), 'data/\n');
  fs.writeFileSync(file('.env'), 'KEY=1');
  fs.mkdirSync(file('data'));
  fs.writeFileSync(file('data/big'), 'big');
  shell('git init -q && git add index.html', folder);
  const before = shell('git status --porcelain && cat .git/index | shasum', folder).out;
  await job(() => {
    fs.writeFileSync(file('notes.txt'), 'changed');
    fs.writeFileSync(file('.env'), 'KEY=2');
    fs.writeFileSync(file('data/big'), 'bigger');
  });
  const card = await until(lastCard);
  assert.equal(card.files, 1);
  await go(card.before);
  assert.equal(read('.env'), 'KEY=2');
  assert.equal(read('data/big'), 'bigger');
  assert.equal(shell('git status --porcelain && cat .git/index | shasum', folder).out, before);
});

test('nothing changed means no card, and hidden jobs show none', async () => {
  await job(() => {});
  await job(() => fs.writeFileSync(file('index.html'), 'two'), { worked: true, isHidden: true });
  await new Promise(resolve => setTimeout(resolve, 200));
  assert.equal(cards('work-card').length, 0);
});

test('going back waits until nobody works in the folder', async () => {
  await job(() => fs.writeFileSync(file('index.html'), 'two'));
  const card = await until(lastCard);
  Folders.startJob('patch');
  await keepBefore('patch', ...edit(file('index.html')));
  await assert.rejects(go(card.before), /still working/);
  await Folders.finishJob('patch', DONE);
  await go(card.before);
});

test('only the newest card can be undone directly', async () => {
  await job(() => fs.writeFileSync(file('index.html'), 'two'));
  await until(lastCard);
  await job(() => fs.writeFileSync(file('index.html'), 'three'));
  await until(() => cards('work-card').length === 2);
  assert.deepEqual(
    cards('work-card').map(({ work }) => !!work.isOld),
    [true, false],
  );
});

test('finds the project, and never something wide or private', () => {
  const deep = makeProject('deep', { 'package.json': '{}', 'src/app.js': '' });
  assert.equal(where.projectAround(path.join(deep, 'src/not/yet.js')), deep);
  assert.equal(where.projectAround(path.join(home, 'Documents/a.txt')), '');
  fs.mkdirSync(path.join(home, 'Library/x'), { recursive: true });
  fs.writeFileSync(path.join(home, 'Library/x/package.json'), '{}');
  assert.equal(where.projectAround(path.join(home, 'Library/x/a.js')), '');
  fs.writeFileSync(path.join(home, 'package.json'), '{}');
  assert.equal(where.projectAround(path.join(home, 'loose.js')), '');
  fs.rmSync(path.join(home, 'package.json'));
  assert.equal(where.projectOf('patch', 'Bash', { command: `cd "${deep}/src" && ls` }), deep);
  assert.equal(where.projectOf('patch', 'Bash', { command: `cat ${deep}/src/app.js` }), deep);
});

test('a new repository inside, or a folder that is gone, does not stop undo', async () => {
  await job(() => {
    fs.writeFileSync(file('index.html'), 'two');
    fs.mkdirSync(file('inner'));
    fs.writeFileSync(file('inner/a.txt'), 'inner');
    shell('git init -q && git add . && git -c user.name=a -c user.email=a@b.c commit -qm x', file('inner'));
  });
  await go((await until(lastCard)).before);
  assert.equal(read('index.html'), 'one');
  assert.equal(read('inner/a.txt'), 'inner');
  db.transcripts.patch = [];
  await job(() => fs.renameSync(folder, `${folder}-moved`));
  await go((await until(lastCard)).before);
  assert.equal(read('index.html'), 'one');
  assert.equal(read('notes.txt'), 'mine');
});

test('a folder that grew too large can still go back', async () => {
  await job(() => {
    fs.writeFileSync(file('index.html'), 'two');
    fs.mkdirSync(file('many'));
    for (let each = 0; each < 20_001; each++) fs.writeFileSync(file(`many/${each}`), '');
  });
  await go((await until(lastCard)).before);
  assert.equal(read('index.html'), 'one');
});

test('a file that is ignored now is asked about before it is covered', async () => {
  fs.writeFileSync(file('data.json'), 'old');
  await job(() => fs.writeFileSync(file('.gitignore'), 'data.json\n'));
  shell('true', folder);
  await job(() => {
    fs.writeFileSync(file('index.html'), 'two');
  });
  const { looks, now } = Folders.OPS['folder-looks']({
    agentId: 'patch',
    folderId: (await until(lastCard)).folderId,
  });
  fs.rmSync(file('data.json'));
  await go(now, true);
  fs.writeFileSync(file('data.json'), 'precious');
  const answer = await go(looks[0].id);
  if (!answer.needsYes) assert.equal(read('data.json'), 'precious');
  else {
    assert.equal(read('data.json'), 'precious');
    await go(looks[0].id, true);
    const own = Folders.OPS['folder-looks']({ agentId: 'patch', folderId: lastCard().folderId });
    await go(own.looks.findLast(({ title }) => title === 'Your own changes').id, true);
    assert.equal(read('data.json'), 'precious');
  }
});

test('undo and bring back leave ignored files where they are', async () => {
  await job(() => {
    fs.writeFileSync(file('.gitignore'), 'data.db\ndist\n');
    fs.writeFileSync(file('data.db'), 'rows');
    fs.mkdirSync(file('dist'));
    fs.writeFileSync(file('dist/a.js'), 'built');
  });
  const card = await until(lastCard);
  assert.deepEqual(await go(card.before), {});
  assert.deepEqual(await go(card.after), {});
  assert.equal(read('data.db'), 'rows');
  assert.equal(read('dist/a.js'), 'built');
});

test('a job that carries on with another model keeps its first look', async () => {
  Folders.startJob('patch');
  await keepBefore('patch', ...edit(file('index.html')));
  fs.writeFileSync(file('index.html'), 'half');
  Folders.startJob('patch');
  await keepBefore('patch', ...edit(file('index.html')));
  fs.writeFileSync(file('index.html'), 'whole');
  await Folders.finishJob('patch', DONE);
  await go((await until(lastCard)).before);
  assert.equal(read('index.html'), 'one');
});

test('a lock left behind by a crash does not stop the copies', async () => {
  await job(() => fs.writeFileSync(file('index.html'), 'two'));
  const { folderId } = await until(lastCard);
  fs.writeFileSync(path.join(process.env.BROK_DATA, 'folder-copies', folderId, 'index.lock'), '');
  await job(() => fs.writeFileSync(file('index.html'), 'three'));
  await until(() => cards('work-card').length === 2);
});

test('a job cut off by a restart still gets its card', async () => {
  const { closeLeftOver } = await import('../../backend/src/modules/folders/jobs/after.ts');
  Folders.startJob('patch');
  await keepBefore('patch', ...edit(file('index.html')));
  fs.writeFileSync(file('index.html'), 'half');
  await closeLeftOver();
  const card = await until(lastCard);
  assert.match(card.title, /was cut off/);
  await Folders.finishJob('patch', { worked: false, isHidden: true });
  await go(card.before);
  assert.equal(read('index.html'), 'one');
});
