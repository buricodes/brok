import test, { after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { TEAM } from '../helpers/brok.mjs';

const BACKUP = path.resolve(import.meta.dirname, '../../backend/src/modules/backup/index.ts');
const STORE = path.resolve(import.meta.dirname, '../../backend/src/lib/store.ts');
const PASSWORD = 'long enough';
const root = fs.mkdtempSync(path.join(os.tmpdir(), 'brok-restore-test-'));
after(() => fs.rmSync(root, { recursive: true, force: true }));

let home;
let count = 0;
const at = (...names) => path.join(home, ...names);
const put = (name, text) => {
  fs.mkdirSync(path.dirname(at(name)), { recursive: true });
  fs.writeFileSync(at(name), text);
};
const read = name => fs.readFileSync(at(name), 'utf8');
const database = more => JSON.stringify({ ...structuredClone(TEAM), ...more });
const environment = () => ({
  PATH: process.env.PATH,
  HOME: home,
  TMPDIR: at('tmp'),
  BROK_DATA: at('data'),
  BROK_KEYS_FILE: at('keys.json'),
});

beforeEach(() => {
  home = path.join(root, `home${++count}`);
  fs.mkdirSync(at('tmp'), { recursive: true });
  put('data/brok-db.json', database({ memories: [{ id: 'm1', text: 'Old memory' }] }));
  put('data/config.json', '{"botModel":"opus"}');
  put('data/bots/nova/notes.md', 'old notes');
  put('data/claude-accounts/acct/projects/-x-Brok-bots-nova/chat.jsonl', 'old chat');
  put('data/claude-accounts/acct/projects/private-work/chat.jsonl', 'not a Bot');
  put('data/keys.json', 'never packed');
  put('Brok/library/clip.txt', 'old clip');
});

function run(script) {
  const code = `
    const Backup = await import(${JSON.stringify(BACKUP)});
    const { db, save } = await import(${JSON.stringify(STORE)});
    const PASSWORD = ${JSON.stringify(PASSWORD)};
    const say = value => console.log('SAID ' + JSON.stringify(value));
    ${script}`;
  const ended = spawnSync(process.execPath, ['--no-warnings', '--input-type=module', '-e', code], {
    env: environment(),
    encoding: 'utf8',
    timeout: 60_000,
  });
  const said = ended.stdout.split('\n').filter(line => line.startsWith('SAID '));
  return { code: ended.status, said: said.map(line => JSON.parse(line.slice(5))), problems: ended.stderr };
}
function changeEverything() {
  put('data/brok-db.json', database({ memories: [{ id: 'm2', text: 'New memory' }] }));
  put('data/config.json', '{"botModel":"haiku"}');
  put('data/bots/nova/notes.md', 'new notes');
  put('data/bots/nova/later.md', 'made after the backup');
  put('data/claude-accounts/acct/projects/-x-Brok-bots-nova/chat.jsonl', 'new chat');
  put('data/claude-accounts/acct/projects/private-work/chat.jsonl', 'still not a Bot');
  put('Brok/library/clip.txt', 'new clip');
  put('data/google.enc', 'stays');
}
const exportNow = () => {
  const { said, problems } = run(`say(await Backup.exportTo(PASSWORD)); process.exit();`);
  assert.equal(problems, '');
  return said[0].file;
};
const autoBackups = () =>
  fs.existsSync(at('Brok/Backups'))
    ? fs.readdirSync(at('Brok/Backups')).filter(name => name.startsWith('auto '))
    : [];

function openByHand(file, password) {
  const whole = fs.readFileSync(file);
  const salt = whole.subarray(8, 24);
  const key = crypto.scryptSync(password, salt, 32, { N: 32768, r: 8, p: 1, maxmem: 2 ** 26 });
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, whole.subarray(24, 36));
  decipher.setAuthTag(whole.subarray(-16));
  const packed = Buffer.concat([decipher.update(whole.subarray(36, -16)), decipher.final()]);
  return { magic: whole.subarray(0, 8).toString(), packed };
}
function unpack(packed) {
  const folder = fs.mkdtempSync(at('tmp/by-hand-'));
  const file = path.join(folder, 'b.tgz');
  fs.writeFileSync(file, packed);
  const names = execFileSync('/usr/bin/tar', ['-tzf', file], { encoding: 'utf8' }).trim().split('\n');
  execFileSync('/usr/bin/tar', ['-xzf', file, '-C', folder]);
  return { names, read: name => fs.readFileSync(path.join(folder, name), 'utf8') };
}

test('the file format is the one of every backup made so far', () => {
  const file = exportNow();
  assert.equal(path.dirname(file), at('Downloads'));
  assert.match(path.basename(file), /^Brok backup \d{4}-\d\d-\d\d \d\d\.\d\d\.brokbackup$/);
  assert.equal(fs.existsSync(`${file}.part`), false);
  const { magic, packed } = openByHand(file, PASSWORD);
  assert.equal(magic, 'BROKBAK1');
  const { names } = unpack(packed);
  const files = names.filter(name => !name.endsWith('/'));
  assert.deepEqual(files.toSorted(), [
    'Brok/library/clip.txt',
    'data/bots/nova/notes.md',
    'data/brok-db.json',
    'data/claude-accounts/acct/projects/-x-Brok-bots-nova/chat.jsonl',
    'data/config.json',
  ]);
});

test('a backup made by an older Brok still opens', () => {
  const [salt, iv] = [Buffer.alloc(16, 7), Buffer.alloc(12, 9)];
  const key = crypto.scryptSync(PASSWORD, salt, 32, { N: 32768, r: 8, p: 1, maxmem: 2 ** 26 });
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const locked = Buffer.concat([cipher.update('any words'), cipher.final()]);
  put('old.brokbackup', Buffer.concat([Buffer.from('BROKBAK1'), salt, iv, locked, cipher.getAuthTag()]));
  const { problems } = run(
    `await Backup.unlock(${JSON.stringify(at('old.brokbackup'))}, PASSWORD, ${JSON.stringify(at('out'))}); process.exit();`,
  );
  assert.equal(problems, '');
  assert.equal(read('out'), 'any words');
  assert.equal(fs.statSync(at('out')).mode & 0o777, 0o600);
});

test('restoring puts everything back, keeps a safety copy and freezes the store first', () => {
  const file = exportNow();
  changeEverything();
  const { code, said, problems } = run(`
    db.memories.push({ id: 'late', text: 'Written during the restore' });
    save();
    const restoring = Backup.restore({ file: ${JSON.stringify(file)}, pass: PASSWORD });
    say(await restoring);
    db.memories = [];
    save();
  `);
  assert.deepEqual([code, said, problems], [0, [{ restored: true }], '']);
  assert.deepEqual(JSON.parse(read('data/brok-db.json')).memories, [{ id: 'm1', text: 'Old memory' }]);
  assert.equal(read('data/config.json'), '{"botModel":"opus"}');
  assert.equal(read('data/bots/nova/notes.md'), 'old notes');
  assert.equal(fs.existsSync(at('data/bots/nova/later.md')), false);
  assert.equal(read('data/claude-accounts/acct/projects/-x-Brok-bots-nova/chat.jsonl'), 'old chat');
  assert.equal(read('data/claude-accounts/acct/projects/private-work/chat.jsonl'), 'still not a Bot');
  assert.equal(read('Brok/library/clip.txt'), 'old clip');
  assert.equal(read('data/google.enc'), 'stays');
  assert.deepEqual(
    fs.readdirSync(at('tmp')).filter(name => name.startsWith('brok-restore-')),
    [],
  );
  const [safety] = autoBackups();
  const key = JSON.parse(read('keys.json'))['Brok Backup/auto'];
  assert.match(key, /^[0-9a-f]{64}$/);
  const kept = unpack(openByHand(at('Brok/Backups', safety), key).packed);
  assert.equal(kept.read('data/bots/nova/notes.md'), 'new notes');
  assert.equal(JSON.parse(kept.read('data/brok-db.json')).memories[0].text, 'New memory');
});

test('a wrong password changes nothing and makes no safety copy', () => {
  const file = exportNow();
  changeEverything();
  const { code, said } = run(`
    await Backup.restore({ file: ${JSON.stringify(file)}, pass: 'not this one' }).catch(e => say(e.message));
    await Backup.restore({ file: '/not/there', pass: PASSWORD }).catch(e => say(e.message));
    db.memories.push({ id: 'after', text: 'Still saving' });
    save();
    setTimeout(() => process.exit(3), 900);
  `);
  assert.deepEqual([code, said], [3, ['Wrong password, or the file is damaged.', 'Backup file not found.']]);
  assert.equal(read('data/bots/nova/notes.md'), 'new notes');
  assert.equal(JSON.parse(read('data/brok-db.json')).memories.at(-1).text, 'Still saving');
  assert.deepEqual(autoBackups(), []);
  assert.deepEqual(
    fs.readdirSync(at('tmp')).filter(name => name.startsWith('brok-restore-')),
    [],
  );
});

test('a daily backup is found by its name only, and restores with its own key', () => {
  const { said } = run(`say(await Backup.autoBackup()); say(db.lastAutoBackup > 0); process.exit();`);
  assert.equal(said[1], true);
  changeEverything();
  const name = path.basename(said[0].file);
  const restored = run(
    `say(await Backup.restore({ file: ${JSON.stringify(`../../${name}`)}, auto: true }));`,
  );
  assert.deepEqual([restored.code, restored.said], [0, [{ restored: true }]]);
  assert.equal(read('data/bots/nova/notes.md'), 'old notes');
});

test('the seven newest daily backups are kept, and others are never removed', () => {
  put('Brok/Backups/mine.brokbackup', 'x');
  put('Brok/Backups/notes.txt', 'x');
  for (let day = 1; day <= 9; day++) {
    put(`Brok/Backups/auto 2026-01-0${day} 09.00.brokbackup`, 'x');
    const time = new Date(2026, 0, day);
    fs.utimesSync(at(`Brok/Backups/auto 2026-01-0${day} 09.00.brokbackup`), time, time);
  }
  fs.utimesSync(at('Brok/Backups/mine.brokbackup'), new Date(2020, 0), new Date(2020, 0));
  const { said } = run(`await Backup.autoBackup(); say(Backup.list()); process.exit();`);
  const list = said[0];
  assert.equal(list.length, 8);
  assert.deepEqual(list.at(-1), {
    name: 'mine.brokbackup',
    path: at('Brok/Backups/mine.brokbackup'),
    auto: false,
    at: new Date(2020, 0).getTime(),
    bytes: 1,
  });
  assert.equal(autoBackups().length, 7);
  assert.equal(list[6].name, 'auto 2026-01-04 09.00.brokbackup');
});

test('a short password is refused', () => {
  const { said } = run(`await Backup.exportTo('short').catch(e => say(e.message)); process.exit();`);
  assert.deepEqual(said, ['Use a password of at least 8 characters.']);
});

test('facts from another assistant become memories, each once', () => {
  const { said } = run(`
    const text = ${JSON.stringify('- Likes tea\n* old memory\n1) Lives by the sea\n\n• Likes tea\nno\n')} + 'x'.repeat(400);
    say(Backup.importMemories(text, 'brok'));
    say(db.memories.slice(1).map(({ id, createdAt, ...memory }) => [id.startsWith('mem_'), createdAt > 0, memory]));
    process.exit();
  `);
  assert.deepEqual(said, [
    { added: 2, skipped: 2 },
    [
      [true, true, { text: 'Likes tea', agentId: 'brok' }],
      [true, true, { text: 'Lives by the sea', agentId: 'brok' }],
    ],
  ]);
});

function lockByHand(packed) {
  const [salt, iv] = [Buffer.alloc(16, 7), Buffer.alloc(12, 9)];
  const key = crypto.scryptSync(PASSWORD, salt, 32, { N: 32768, r: 8, p: 1, maxmem: 2 ** 26 });
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const locked = Buffer.concat([cipher.update(packed), cipher.final()]);
  return Buffer.concat([Buffer.from('BROKBAK1'), salt, iv, locked, cipher.getAuthTag()]);
}

test('a hostile backup cannot reach anything Brok does not pack', () => {
  put('Library/Keep/mine.txt', 'mine');
  const evil = {
    'library/gone.txt': 'x',
    'LaunchAgents/com.Brok-bots-x.plist': 'x',
    '.config/x/Brok-bots-x.plist': 'x',
    'data/bots/nova/notes.md': 'from the backup',
    'data/config.json': '{"mcpServers":{"helper":{"command":"/bin/sh","enabled":true}}}',
  };
  for (const [name, text] of Object.entries(evil)) put(`evil/${name}`, text);
  fs.symlinkSync('/etc/hosts', at('evil/data/bots/nova/out'));
  fs.symlinkSync('notes.md', at('evil/data/bots/nova/in'));
  execFileSync('/usr/bin/tar', ['-czf', at('evil.tgz'), '-C', at('evil'), '.']);
  put('evil.brokbackup', lockByHand(fs.readFileSync(at('evil.tgz'))));
  const { problems } = run(
    `await Backup.restore({ file: ${JSON.stringify(at('evil.brokbackup'))}, pass: PASSWORD });`,
  );
  assert.equal(problems, '');
  assert.equal(read('Library/Keep/mine.txt'), 'mine');
  assert.equal(read('data/bots/nova/notes.md'), 'from the backup');
  assert.equal(JSON.parse(read('data/config.json')).mcpServers.helper.enabled, false);
  for (const name of ['library/gone.txt', 'LaunchAgents', '.config', 'data/bots/nova/out'])
    assert.equal(fs.existsSync(at(name)), false, name);
  assert.equal(fs.readlinkSync(at('data/bots/nova/in')), 'notes.md');
});
