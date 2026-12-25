import test, { before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { useRecording } from '../helpers/recording.mjs';
import { chatRow, useSandbox } from '../helpers/sandbox.mjs';

const box = useSandbox();
const steady = text =>
  text
    .replaceAll(fs.realpathSync(box.folder), '/folder')
    .replaceAll(box.folder, '/folder')
    .replace(/\b\d{13}(\.\d+)?\b/g, '1');
const record = useRecording(path.join(import.meta.dirname, 'skills.json'), steady);
let title;
let db;
let Skills;
let changes;
const same = (name, value) => record(`${title}: ${name}`, value);
const refusal = run => {
  try {
    return { answer: run() };
  } catch (error) {
    return { error: error.message };
  }
};
const folder = path.join(box.folder, 'bots', 'nova', '.claude/skills');
const files = () => fs.readdirSync(folder, { recursive: true }).sort();
const read = name => fs.readFileSync(path.join(folder, name), 'utf8');
const save = (name, content, description = 'Does it') => Skills.save('nova', { name, description, content });
const past = (id, at, body) => {
  fs.mkdirSync(path.join(folder, id, '.history'), { recursive: true });
  fs.writeFileSync(path.join(folder, id, '.history', `${at}.md`), `---\nname: ${id}\n---\n\n${body}\n`);
};

before(async () => {
  ({ db } = await import('../../backend/src/lib/store.ts'));
  Skills = await import('../../backend/src/modules/skills/index.ts');
  const Transcript = await import('../../backend/src/lib/transcript.ts');
  Transcript.onStateChanged((agentId, families) => changes.push([agentId, families]));
});
beforeEach(context => {
  title = context.name;
  changes = [];
  fs.rmSync(folder, { recursive: true, force: true });
});

test('saving', () => {
  assert.equal(Skills.WORK, path.join(box.folder, 'bots'));
  same('none', [Skills.list('nova'), Skills.overview('nova'), Skills.versions('nova', 'x')]);
  same('names', ['Find  Hotels!', '--', '', 'é', 'a'.repeat(80)].map(Skills.slug));
  same('saved', save('Find Hotels', 'Look here', 'Finds\nhotels: "good" ones'));
  same('file', read('find-hotels/SKILL.md'));
  same('told', changes);
  save('Find hotels', 'Look there', undefined);
  assert.equal(Skills.versions('nova', 'Find Hotels').length, 1);
  same('second file', read('find-hotels/SKILL.md'));
  same('empty', Skills.save('nova', { name: 'Empty' }));
  same('empty file', read('empty/SKILL.md'));
  fs.mkdirSync(path.join(folder, 'no-file'));
  fs.mkdirSync(path.join(folder, 'plain'));
  fs.writeFileSync(path.join(folder, 'plain', 'SKILL.md'), 'Only words');
  fs.mkdirSync(path.join(folder, 'odd'));
  fs.writeFileSync(
    path.join(folder, 'odd', 'SKILL.md'),
    '---\nname: "Odd one"\nno colon\n: x\ndescription: \'a: b\'\n---\nBody\n---\nmore',
  );
  same('list', Skills.list('nova'));
  same('overview', Skills.overview('nova'));
  same('where', Skills.fileOf('nova', 'Odd One'));
  Skills.remove('nova', 'Find Hotels');
  Skills.remove('nova', 'find hotels');
  assert.ok(!files().some(file => file.startsWith('find-hotels')));
});

test('a long name cut right after a dash', () => {
  const name = `${'a'.repeat(59)} long`;
  save(name, 'One');
  save(name, 'Two');
  same(
    'files',
    files().map(file => file.replace(/\d{13}/, 'time')),
  );
  same('overview', Skills.overview('nova'));
});

test('earlier versions', () => {
  save('Trip', 'Four');
  same(
    'no earlier one',
    refusal(() => Skills.rollback('nova', 'trip')),
  );
  past('trip', 1000, 'One');
  past('trip', 2000, 'Two\r');
  past('trip', 3000, 'Two');
  past('trip', 4000, 'Three');
  fs.writeFileSync(path.join(folder, 'trip', '.history', 'notes.md'), 'x');
  same('versions', Skills.versions('nova', 'trip'));
  same('story', Skills.story('nova', 'Trip'));
  same('earlier in the overview', Skills.overview('nova'));
  same(
    'gone',
    refusal(() => Skills.story('nova', 'gone')),
  );
  for (const key of [5, 'x', '../../SKILL', undefined])
    same(
      `no version ${key}`,
      refusal(() => Skills.useVersion('nova', 'trip', key)),
    );
  changes = [];
  const { undo } = Skills.useVersion('nova', 'trip', '1000');
  assert.match(read('trip/SKILL.md'), /One/);
  assert.match(read(`trip/.history/${undo}.md`), /Four/);
  same('told', changes);
  Skills.useVersion('nova', 'trip', undo, true);
  assert.match(read('trip/SKILL.md'), /Four/);
  same('after undo', files());
  same('rolled back', Skills.rollback('nova', 'trip'));
  assert.match(read('trip/SKILL.md'), /Three/);
  same('undo lies after the newest', Skills.versions('nova', 'trip').length);
  const far = Date.now() + 1e9;
  past('trip', far, 'Far');
  assert.equal(Skills.useVersion('nova', 'trip', 1000).undo, far + 1);
  for (let at = 1; at < 50; at++) past('trip', at, `Version ${at}`);
  const { cut, versions } = Skills.story('nova', 'trip');
  same('many', [cut, versions.length, versions.at(-1).key]);
});

test('what the window asks for', () => {
  save('Trip', 'One');
  save('Trip', 'Two');
  const given = { agentId: 'nova', id: 'trip' };
  assert.deepEqual(Skills.OPS['skill-story'](given), Skills.story('nova', 'trip'));
  const [key] = Skills.versions('nova', 'trip');
  const { undo } = Skills.OPS['skill-use']({ ...given, key });
  assert.match(read('trip/SKILL.md'), /One/);
  Skills.OPS['skill-use']({ ...given, key: undo, undo: 1 });
  assert.match(read('trip/SKILL.md'), /Two/);
  same(
    'open what is gone',
    refusal(() => Skills.OPS['skill-open']({ agentId: 'nova', id: 'gone' })),
  );
  same(
    'nothing given',
    refusal(() => Skills.OPS['skill-story']({})),
  );
  same('remove', Skills.OPS['skill-remove'](given));
  assert.deepEqual(Skills.list('nova'), []);
});

test('the steps of recent work', () => {
  const [tool] = Skills.TOOLS;
  const recall = (rows, turns) => {
    db.transcripts.nova = rows.map((body, index) => chatRow(`r${index + 1}`, body));
    return tool.run('nova', { turns });
  };
  const user = content => ({ kind: 'message', role: 'user', content });
  const step = (name, summary, status = 'completed') => ({ kind: 'tool-call', name, summary, status });
  const rows = [
    step('early'),
    user('First'),
    step('webSearch', 'hotels'),
    { kind: 'message', role: 'assistant', content: 'Done' },
    user('Second '.repeat(60)),
    step('readFile', 'x'.repeat(300), 'failed'),
    step('writeFile'),
  ];
  same('the tool', tool);
  same('none', recall([]));
  same('without a message', recall([step('early')]));
  same('the last', recall(rows));
  same('two', recall(rows, 2));
  same('too many', recall(rows, 99));
  same('odd number', recall(rows, -3));
  same('while asking', recall([...rows, user('Save that')], 1));
});
