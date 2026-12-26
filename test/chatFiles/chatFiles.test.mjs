import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { useSandbox } from '../helpers/sandbox.mjs';

const { folder } = useSandbox();
const downloads = path.join(process.env.HOME, 'Downloads');
const { CHAT_FILES } = await import('../../backend/src/app/window/actions/chatFiles.ts');
const { sendHtml } = await import('../../backend/src/app/window/files.ts');
const { keepSent } = await import('../../backend/src/lib/files.ts');

const work = path.join(folder, 'bots', 'nova');
fs.mkdirSync(work, { recursive: true });
const write = (name, content) => {
  const file = path.join(work, name);
  fs.writeFileSync(file, content);
  return fs.realpathSync(file);
};
const factsOf = async place => (await CHAT_FILES['file-facts']({ place })).facts;
const inDownloads = name => path.join(downloads, name);

function zipOf(files, { flag = 0, comment = '' } = {}) {
  const locals = [];
  const entries = [];
  let at = 0;
  for (const { name, content = '', method = 8, size } of files) {
    const bytes = Buffer.from(content);
    const packed = method === 8 ? zlib.deflateRawSync(bytes) : bytes;
    const title = Buffer.from(name);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(title.length, 26);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(flag, 8);
    entry.writeUInt16LE(method, 10);
    entry.writeUInt32LE(packed.length, 20);
    entry.writeUInt32LE(size ?? bytes.length, 24);
    entry.writeUInt16LE(title.length, 28);
    entry.writeUInt32LE(at, 42);
    locals.push(local, title, packed);
    entries.push(entry, title);
    at += local.length + title.length + packed.length;
  }
  const directory = Buffer.concat(entries);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt32LE(directory.length, 12);
  end.writeUInt32LE(at, 16);
  end.writeUInt16LE(comment.length, 20);
  return Buffer.concat([...locals, directory, end, Buffer.from(comment)]);
}

test('a table keeps quotes, line breaks and short rows in their place', async () => {
  const place = write('a.csv', '\ufeffName;Note\r\n"Hug; Co";"said ""hi""\nthere"\r\nJo\r\n\r\n');
  assert.deepEqual(await CHAT_FILES['file-table']({ place }), {
    columns: ['Name', 'Note'],
    rows: [
      ['Hug; Co', 'said "hi"\nthere'],
      ['Jo', ''],
    ],
    total: 2,
  });
  assert.equal((await factsOf(place)).count, 2);
});

test('a table from an older program keeps its umlauts, and an empty one has nothing', async () => {
  const old = write('old.csv', Buffer.from('Name\nBäckerei\n', 'latin1'));
  assert.deepEqual((await CHAT_FILES['file-table']({ place: old })).rows, [['Bäckerei']]);
  const empty = write('empty.csv', '');
  assert.deepEqual(await CHAT_FILES['file-table']({ place: empty }), { columns: [], rows: [], total: 0 });
});

test('a very long table shows its start and says how long it really is', async () => {
  const place = write('long.csv', `n\n${'1\n'.repeat(3000)}`);
  const { rows, total } = await CHAT_FILES['file-table']({ place });
  assert.deepEqual([rows.length, total], [2000, 3000]);
});

test('a table over the limit keeps its accents wherever it is cut', async () => {
  for (const start of ['n', 'nn', 'nnn']) {
    const place = write('huge.csv', `${start}\n${'ü€\n'.repeat(900_000)}`);
    assert.deepEqual((await CHAT_FILES['file-table']({ place })).rows[0], ['ü€']);
  }
});

test('files from outside the shown folders stay closed', async () => {
  const secret = path.join(folder, 'config.json');
  assert.equal(await factsOf(secret), null);
  fs.symlinkSync(secret, path.join(work, 'link.csv'));
  assert.equal(await factsOf(path.join(work, 'link.csv')), null);
  await assert.rejects(CHAT_FILES['files-save']({ places: [secret] }), /not there any more/);
  assert.throws(() => CHAT_FILES['file-table']({ place: 5 }), /did not understand/);
});

test('a file a Bot sent is found by its address and saved without replacing anything', async () => {
  const address = keepSent(write('Summary one.txt', 'hello'));
  assert.deepEqual(
    [(await factsOf(address)).name, (await factsOf(address)).kind, (await factsOf(address)).size],
    ['Summary one.txt', 'other', 5],
  );
  const first = await CHAT_FILES['files-save']({ places: [address] });
  const second = await CHAT_FILES['files-save']({ places: [address, '/gone.txt'] });
  assert.deepEqual(first.saved, [inDownloads('Summary one.txt')]);
  assert.deepEqual(second.saved, [inDownloads('Summary one 2.txt')]);
  assert.deepEqual([first.missing, second.missing], [0, 1]);
});

test('a zip shows its files without unpacking and saves only the chosen ones', async () => {
  const files = [
    { name: 'Receipts/' },
    { name: 'Receipts/Zürich.txt', content: 'train '.repeat(50) },
    { name: '__MACOSX/Receipts/._Zürich.txt', content: 'x' },
    { name: 'Read me.txt', content: 'plain', method: 0 },
  ];
  const place = write('Post.zip', zipOf(files, { comment: 'from the accountant' }));
  const { entries, total, isLocked } = await CHAT_FILES['file-archive']({ place });
  assert.deepEqual(entries, [
    { id: 1, path: 'Receipts/Zürich.txt', size: 300 },
    { id: 3, path: 'Read me.txt', size: 5 },
  ]);
  assert.deepEqual([total, isLocked], [2, false]);
  assert.equal((await factsOf(place)).count, 2);

  const one = await CHAT_FILES['archive-save']({ place, ids: [1] });
  assert.deepEqual(one.saved, [inDownloads('Zürich.txt')]);
  assert.equal(fs.readFileSync(one.saved[0], 'utf8'), 'train '.repeat(50));
  const both = await CHAT_FILES['archive-save']({ place, ids: [1, 3] });
  assert.deepEqual(both.saved, [inDownloads('Post')]);
  assert.deepEqual(fs.readdirSync(inDownloads('Post')).sort(), ['Read me.txt', 'Receipts']);
});

test('a zip cannot write outside its own folder', async () => {
  const names = ['../../out.txt', '/etc/out.txt', '..\\up.txt'];
  const place = write('Odd.zip', zipOf(names.map(name => ({ name, content: name }))));
  const { saved } = await CHAT_FILES['archive-save']({ place, ids: [0, 1, 2] });
  const written = fs.readdirSync(saved[0], { recursive: true }).sort();
  assert.deepEqual(written, ['etc', 'etc/out.txt', 'out.txt', 'up.txt']);
  assert.equal(fs.existsSync(path.join(process.env.HOME, 'out.txt')), false);
});

test('a zip keeps the names of its files, and leaves out names that lead nowhere', async () => {
  const long = `${'l'.repeat(200)}.txt`;
  const names = ['.env', '.github/ci.yml', long, '..', '/../.'];
  const place = write('Project.zip', zipOf(names.map(name => ({ name, content: 'x' }))));
  assert.equal((await CHAT_FILES['file-archive']({ place })).total, 3);
  const { saved } = await CHAT_FILES['archive-save']({ place });
  assert.deepEqual(fs.readdirSync(saved[0]).sort(), ['.env', '.github', `${'l'.repeat(120)}.txt`]);
  await assert.rejects(CHAT_FILES['archive-save']({ place, ids: [3] }), /not in the zip/);
  assert.equal(fs.existsSync(`${downloads} 2`), false);
});

test('a zip with more files than the list shows is saved whole', async () => {
  const files = Array.from({ length: 5003 }, (_, id) => ({ name: `f${id}`, content: 'x', method: 0 }));
  const place = write('Many.zip', zipOf(files));
  const { entries, total } = await CHAT_FILES['file-archive']({ place });
  assert.deepEqual([entries.length, total], [5000, 5003]);
  const { saved } = await CHAT_FILES['archive-save']({ place });
  assert.equal(fs.readdirSync(saved[0]).length, 5003);
});

test('a save that cannot be finished leaves nothing behind', async () => {
  const good = { name: 'a', content: 'a' };
  const unknown = write('unknown.zip', zipOf([good, { name: 'b', content: 'b', method: 99 }]));
  await assert.rejects(CHAT_FILES['archive-save']({ place: unknown }));
  const clash = write('clash.zip', zipOf([good, { name: 'a/b', content: 'b' }]));
  await assert.rejects(CHAT_FILES['archive-save']({ place: clash }), /Could not save a\/b/);
  const huge = write(
    'huge.zip',
    zipOf(Array.from({ length: 8 }, (_, id) => ({ name: `h${id}`, size: 290_000_000 }))),
  );
  await assert.rejects(CHAT_FILES['archive-save']({ place: huge }), /too much to save/);
  for (const name of ['unknown', 'clash', 'huge']) assert.equal(fs.existsSync(inDownloads(name)), false);
});

test('locked, damaged and lying zips say what is wrong', async () => {
  const save = place => CHAT_FILES['archive-save']({ place, ids: [0] });
  const locked = write('locked.zip', zipOf([{ name: 'a', content: 'a' }], { flag: 1 }));
  assert.equal((await CHAT_FILES['file-archive']({ place: locked })).isLocked, true);
  await assert.rejects(save(locked), /has a password/);
  await assert.rejects(CHAT_FILES['file-archive']({ place: write('no.zip', 'x'.repeat(99)) }), /damaged/);
  const tiny = write('tiny.zip', 'x');
  await assert.rejects(CHAT_FILES['file-archive']({ place: tiny }), /damaged/);
  const liar = write('liar.zip', zipOf([{ name: 'a', content: 'x'.repeat(9999), size: 3 }]));
  await assert.rejects(save(liar), /damaged/);
  assert.equal((await factsOf(tiny)).count, null);
});

test('an HTML file is shown sealed, and only from the folders of the Bots', async () => {
  const page = write('plan.html', '<h1>Plan</h1><script>1</script>');
  assert.equal((await factsOf(page)).kind, 'page');
  const ask = place => {
    const answer = { status: 0, headers: {}, body: '' };
    sendHtml(
      { headers: { host: '127.0.0.1:1' } },
      {
        writeHead: (status, headers = {}) => Object.assign(answer, { status, headers }),
        end: (body = '') => (answer.body = String(body)),
      },
      place,
    );
    return answer;
  };
  const { status, headers, body } = ask(page);
  assert.deepEqual([status, body], [200, '<h1>Plan</h1><script>1</script>']);
  const seal = headers['content-security-policy'];
  for (const rule of [
    'sandbox allow-scripts;',
    "default-src 'none'",
    "connect-src 'none'",
    'frame-ancestors http://127.0.0.1:1',
  ])
    assert.ok(seal.includes(rule), rule);
  assert.ok(!seal.includes('same-origin'));
  const outside = path.join(folder, 'outside.html');
  fs.writeFileSync(outside, 'private');
  fs.symlinkSync(outside, path.join(work, 'link.html'));
  for (const place of [
    outside,
    path.join(work, 'link.html'),
    write('a.txt', 'x'),
    path.join(work, 'gone.html'),
  ])
    assert.equal(ask(place).status, 404, place);
});
