import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { startBrok } from '../helpers/brok.mjs';

const PICTURE = Buffer.from('89504e470d0a1a0a00', 'hex');
const BROWSER =
  process.platform === 'darwin' ? 'Library/Application Support/Google/Chrome' : '.config/google-chrome';
const hasDatabase = !spawnSync('sqlite3', ['-version']).error;
let brok;
const icon = name => brok.get(`/brok/day/icon?k=${encodeURIComponent(name)}`);
const fill = (file, orders) => spawnSync('sqlite3', [file, orders]);

before(async () => {
  brok = await startBrok(9650);
  const profile = path.join(process.env.HOME, BROWSER, 'Default');
  fs.mkdirSync(profile, { recursive: true });
  if (!hasDatabase) return;
  fill(
    path.join(profile, 'History'),
    `CREATE TABLE urls (url TEXT, title TEXT, last_visit_time INTEGER);
     INSERT INTO urls VALUES ('https://tea.example/a', 'Green tea - Tea''s Shop', 3),
       ('https://tea.example/b', 'Black tea | Tea''s Shop', 2),
       ('https://other.example/', 'Tea''s Shop', 1);`,
  );
  fill(
    path.join(profile, 'Favicons'),
    `CREATE TABLE icon_mapping (page_url TEXT, icon_id INTEGER);
     CREATE TABLE favicon_bitmaps (icon_id INTEGER, width INTEGER, last_updated INTEGER, image_data BLOB);
     INSERT INTO icon_mapping VALUES ('https://tea.example/a', 7), ('https://tea.example/a', 8);
     INSERT INTO favicon_bitmaps VALUES (7, 32, 1, X'${PICTURE.toString('hex')}'), (8, 16, 1, X'00');`,
  );
});
after(() => brok.stop());

test('the icon of a site comes from the own browser', { skip: !hasDatabase }, async () => {
  const response = await icon("Tea's Shop");
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'image/png');
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), PICTURE);
  assert.equal(fs.readdirSync(path.join(process.env.BROK_DATA, 'icons')).length, 2);
});

test('an unknown name has no icon', async () => {
  for (const name of ['', 'Nothing with this name']) {
    const response = await icon(name);
    assert.equal(response.status, 404);
    assert.equal(response.headers.get('cache-control'), 'max-age=600');
  }
  assert.deepEqual(brok.problems, []);
});
