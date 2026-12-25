import test, { beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { useRecording } from '../helpers/recording.mjs';
import { setStage } from './stage.mjs';

const { box, model, db, Transcript, steady } = await setStage({
  database: {
    settings: {
      mainAgentId: 'brok',
      autoReview: {
        isEnabled: true,
        allowInstructions: ['Read my  notes', ' '],
        blockInstructions: ['Send emails', 'x'.repeat(400)],
        approvalMode: 1,
      },
    },
  },
});
const { Rules } = await import('../../backend/src/modules/approvals/index.ts');
const FROM_OLD = structuredClone(db.settings);
const record = useRecording(path.join(import.meta.dirname, 'rules-recorded.json'), steady);
const HOME = process.env.HOME;
let changes;
Transcript.onStateChanged((agentId, families) => changes.push([agentId, families]));

const RULE = { bots: [], does: 'do it', words: '', from: 'request', at: 1, uses: 0, lastAt: 0 };
const rule = (id, level, m, more = {}) => ({ ...RULE, id, level, m, ...more });
const use = (...rules) => (db.settings.botRules = structuredClone(rules));
const refusal = async run => {
  try {
    return { answer: await run() };
  } catch (error) {
    return { error: error.message };
  }
};
const check = async (tool, input, more) => {
  const hit = await Rules.check('nova', tool, input, more);
  return hit && [hit.rule.id, hit.level, !!hit.unsure];
};
const bash = (command, more) => check('Bash', { command }, more);
const COMMANDS = [
  ...['git push', 'git push origin feature', 'git push origin main', 'git push origin HEAD:main'],
  ...['git -C /work push origin feature', 'git push -f origin feature', 'git push --force-with-lease'],
  ...['git push origin +feature', 'git push origin :feature', 'git push --tags', 'git -c a=b push'],
  ...['git add . && git push origin feature', 'cd /work && git push origin feature | tail -3'],
  ...['git push origin feature; make', 'git push origin feature > log', 'git push origin feature 2>&1'],
  ...['git push origin $BRANCH', 'git "push" origin feature', "git 'push' origin feature"],
  ...['git\\ push', 'git push \\\n origin feature', 'A=1 git push', 'echo "git push"', 'git reset --hard'],
  ...['git status', 'git', 'git --version', 'git config x', 'npm run build', 'npm run', 'npm install tea'],
  ...['rm a', '/bin/rm a', 'find . -delete', 'unlink a', 'ls | xargs rm', 'warm a', 'sudo rm a', 'mkdir a'],
  ...['echo "unclosed', "echo 'unclosed", '', '   ', ';;', 'ls # push', 'echo "a\\"b"', 'echo "$HOME"'],
];

beforeEach(() => {
  db.settings = { mainAgentId: 'brok' };
  changes = [];
  model.asked.length = 0;
  model.answer = () => '';
});

test('old instructions became rules', () => record('from old instructions', FROM_OLD));

test('how a command is read', () => {
  for (const command of COMMANDS) record(`read: ${command}`, Rules.parts(command));
});

test('which commands a rule is about', async () => {
  const push = { cmds: [['git', 'push']] };
  const rules = {
    'may push': rule('r', 'free', push),
    'may push, not to main': rule('r', 'free', { ...push, notMain: true }),
    'must ask to push': rule('r', 'ask', push),
    'may use git': rule('r', 'free', { cmds: [['git']] }),
    'may delete': rule('r', 'free', { cmds: [['rm']] }),
    'never deletes': rule('r', 'never', { cmds: [['rm']] }),
    'may run npm': rule('r', 'free', { cmds: [['npm', 'run', 'build'], ['npm']] }),
  };
  for (const [name, one] of Object.entries(rules)) {
    use(one);
    const about = [];
    for (const command of COMMANDS) if (await bash(command)) about.push(command);
    record(`about: ${name}`, about);
  }
});

test('which files and tools a rule is about', async () => {
  const files = ['/work/shop/a.txt', '/work/shop', '/work/shopping/a.txt', '/work/shop/.git/hooks/x'];
  files.push('/work/shop/sub/.zshrc', '../../../work/shop/a.txt', '~/a.txt', `${HOME}/a.txt`, '');
  for (const level of ['free', 'never']) {
    use(rule('work', level, { files: '/work/shop' }), rule('home', level, { files: HOME }));
    for (const file of files)
      record(`file, ${level}: ${file.replace(HOME, 'HOME')}`, [
        await check('Write', { file_path: file }),
        await check('NotebookEdit', { notebook_path: file }),
        await check('Read', { file_path: file }),
        await bash(`cp x ${file}`),
      ]);
    use(rule('one', level, { tool: 'mcp__shop' }));
    for (const tool of ['mcp__shop', 'mcp__shop__order', 'mcp__shopping__order', 'Read'])
      record(`tool, ${level}: ${tool}`, await check(tool, {}));
  }
});

test('the strictest rule wins and is counted', async () => {
  const m = { cmds: [['make']] };
  use(rule('a', 'free', m), rule('b', 'ask', m), rule('c', 'never', m, { bots: ['scone'] }));
  record('strictest', { hit: await bash('make'), rules: db.settings.botRules.map(({ uses }) => uses) });
  delete db.settings.botRules[1].uses;
  await bash('make');
  assert.equal(db.settings.botRules[1].uses, 1);
  assert.ok(db.settings.botRules[1].lastAt > 1);
  use();
  assert.equal(await bash('make'), null);
});

test('rules in words are matched by the model', async () => {
  const words = { words: true, groups: ['commands', 'web'], reads: false };
  const sendMail = rule('mail', 'ask', words, { words: 'Ask before you send mail' });
  const mayTidy = rule('tidy', 'free', words, { words: 'You may tidy up' });
  const reads = rule('news', 'never', { ...words, reads: true }, { words: 'Never read the news' });
  use(sendMail, mayTidy, reads);
  model.answer = () => '{"match":[1,2,9]}';
  record('words: ask and free', await bash('mail a'));
  record('words: the question', model.asked[0].question.messages[0].content);
  record('words: again', [await bash('mail a'), model.asked.length]);
  model.answer = () => '{"match":[2]}';
  record('words: free', await bash('tidy'));
  record('words: safe', [await bash('ls', { safe: true }), model.asked.at(-1).question.messages[0].content]);
  model.answer = () => 'no idea';
  record('words: no answer', await bash('mail b'));
  use(mayTidy);
  record('words: no answer about a free rule', await bash('mail c'));
  const before = model.asked.length;
  record('words: another group', [await check('Write', { file_path: '/a' }), model.asked.length - before]);
  use(sendMail);
  model.answer = () => {
    db.settings.botRules = [];
    return '{"match":[1]}';
  };
  record('words: taken away meanwhile', await bash('mail d'));
});

test('which rules in words a tool belongs to', async () => {
  const seen = {};
  for (const group of ['commands', 'files', 'web', 'browser', 'apps']) {
    use(rule(group, 'ask', { words: true, groups: [group], reads: true }));
    model.answer = () => '{"match":[1]}';
    for (const tool of [
      ...['Bash', 'Write', 'Read', 'Grep', 'WebFetch', 'WebSearch', 'TodoWrite', 'mcp__shop__order'],
      ...['mcp__browser__browser_click', 'mcp__browser__browser_snapshot', 'mcp__brok__remember'],
    ])
      if (await check(tool, { a: 1 })) (seen[group] ??= []).push(tool);
    if (await check('anything', {}, { app: {} })) seen[group].push('an app');
  }
  record('groups', seen);
});

test('rules by key', () => {
  use(rule('a', 'free', { key: 'mac:x' }), rule('b', 'never', { key: 'mac:x' }, { bots: ['scone'] }));
  assert.equal(Rules.forKey('nova', 'mac:x'), 'free');
  assert.equal(Rules.forKey('scone', 'mac:x'), 'never');
  assert.equal(Rules.forKey('nova', 'mac:y'), '');
  assert.equal(Rules.forKey('nova'), '');
});

test('what a request may become', () => {
  const offers = [
    ...['git push', 'git add . && git commit -m x', 'npm install tea', 'npm run build', 'npm ci', 'ls', ''],
    ...['rm a', 'sudo x', 'git reset --hard', 'docker ps', 'python3 a.py', './run me', '/opt/x a', 'a "$B"'],
    ...['a; b; c; d', 'a; b; c; d; e', 'gh pr create', 'gh api x', 'make && make test', 'git -C /x push'],
  ];
  for (const command of offers) {
    record(`offer: ${command}`, Rules.offer('nova', 'Bash', { command }));
    record(`offer in words: ${command}`, Rules.offer('nova', 'Bash', { command, description: 'Send  It.' }));
  }
  const files = ['/work/shop/a.txt', '~/a.txt', '/a.txt', '/work/.git/config', `${box.folder}/a.txt`, ''];
  for (const file of files)
    record(
      `offer file: ${file.replace(box.folder, 'DATA')}`,
      Rules.offer('nova', 'Edit', { file_path: file }),
    );
  for (const tool of ['mcp__my-shop__order_tea', 'WebFetch', 'mcp__odd'])
    record(`offer tool: ${tool}`, Rules.offer('nova', tool, {}));
});

test('adding, changing, removing and bringing back', async () => {
  const { OPS } = Rules;
  const first = Rules.add({
    bots: ['nova'],
    does: 'push  code',
    level: 'free',
    m: { cmds: [['git', 'push']] },
  });
  Rules.add({ does: 'send mail', level: 'ask', m: { words: true, groups: ['apps'], reads: false } });
  record('added', db.settings.botRules);
  const again = Rules.add({ bots: ['nova'], does: 'push', level: 'ask', m: { cmds: [['git', 'push']] } });
  assert.equal(again, first);
  record('changed by adding again', [db.settings.botRules, changes]);
  const words = db.settings.botRules[0].id;
  record('list', OPS.rules());
  record('stricter words', [OPS['rule-set']({ id: words, level: 'never' }), db.settings.botRules]);
  record('removed', OPS['rule-remove']({ id: first.id }));
  record('removed twice', await refusal(() => OPS['rule-remove']({ id: first.id })));
  record('back', OPS['rule-back']({ id: first.id }));
  record('back twice', await refusal(() => OPS['rule-back']({ id: first.id })));
  record('unknown level', await refusal(() => OPS['rule-set']({ id: first.id, level: 'often' })));
  record('unknown rule', await refusal(() => OPS['rule-set']({ id: 'x', level: 'ask' })));
  record('add with no level', await refusal(() => Rules.add({ does: 'x', level: 'often', m: {} })));
  use(
    rule('rm', 'ask', { cmds: [['rm']] }),
    rule('push', 'free', { cmds: [['git', 'push']], notMain: true }),
  );
  record('risky stays asking', await refusal(() => OPS['rule-set']({ id: 'rm', level: 'free' })));
  OPS['rule-set']({ id: 'push', level: 'ask' });
  record('no longer about main', db.settings.botRules);
  use(
    rule('gone', 'ask', { tool: 'x' }, { bots: ['deleted'] }),
    rule('half', 'ask', {}, { bots: ['x', 'nova'] }),
  );
  record('rules of deleted Bots', OPS.rules());
  use(...Array.from({ length: 200 }, (_, i) => rule(`r${i}`, 'ask', { tool: `t${i}` })));
  record('too many', await refusal(() => Rules.add({ does: 'x', level: 'ask', m: { tool: 'x' } })));
});

test('old choices are shown as rules', async () => {
  const { OPS } = Rules;
  const old = [
    'Bash:git',
    'Bash:rm',
    'Bash:$(x)',
    'mcp__my_shop__order_tea',
    'mac:open:Notes_app',
    'WebFetch',
  ];
  db.settings.alwaysAllow = [...old, '', 7];
  record('old: list', OPS.rules());
  record('old: removed', [OPS['rule-remove']({ id: 'old:Bash:git' }), db.settings.alwaysAllow]);
  record('old: back', [OPS['rule-back']({ id: 'old:Bash:git' }), db.settings.alwaysAllow]);
  record('old: changed', [OPS['rule-set']({ id: 'old:WebFetch', level: 'ask' }), db.settings]);
  record('old: unknown', await refusal(() => OPS['rule-remove']({ id: 'old:x' })));
  const covered = ['rm a', 'rm a && ls', 'ls', 'rm a > b', 'rm a; make', undefined];
  record('old: covers', covered.map(Rules.oldCovers));
  db.settings.alwaysAllow = [];
  assert.equal(Rules.oldCovers('rm a'), false);
});

test('writing a rule as a sentence', async () => {
  const add = text => refusal(() => Rules.OPS['rule-add']({ text }));
  const sentence = 'Nova may send me PDFs without asking';
  for (const text of ['', 'short', 'x'.repeat(401), 'Nova must never  post', 'Nova may post, no need to ask'])
    record(`write alone: ${text.slice(0, 40)}`, [await add(text), db.settings.botRules]);
  db.settings.botRules = [];
  record('write alone: every Bot asks', [await add('Sending mail needs my word'), db.settings.botRules]);
  const answers = {
    'not a rule': { ok: false },
    'a full answer': {
      ok: true,
      bots: ['nova', 'Launch'],
      level: 'free',
      does: 'send you PDFs',
      groups: ['apps', 'x'],
    },
    'a reading rule': { ok: true, bots: [], level: 'never', does: 'read mail', groups: [], reads: true },
    'an odd level': { level: 'often' },
  };
  for (const [name, answer] of Object.entries(answers)) {
    db.settings.botRules = [];
    model.answer = () => JSON.stringify(answer);
    record(`write: ${name}`, [await add(sentence), db.settings.botRules]);
  }
  record('write: the question', model.asked.at(-1).question.messages[0].content);
  use(rule('own', 'free', { words: true, groups: ['web'] }, { from: 'words', words: 'My own words' }));
  Rules.OPS['rule-set']({ id: 'own', level: 'ask' });
  record('write: own words after a change', db.settings.botRules);
});

test('what a Bot is told about its rules', () => {
  assert.equal(Rules.promptNote('nova'), '');
  const m = { tool: 'x' };
  use(
    rule('a', 'free', m, { does: 'read' }),
    rule('b', 'ask', m, { does: 'write', bots: ['nova', 'scone'] }),
    rule('c', 'never', m, { does: 'post', bots: ['scone'] }),
    rule('d', 'never', m, { words: 'Never shout', bots: ['nova'] }),
    rule('e', 'never', m, { does: 'post', bots: ['nova', 'deleted'] }),
  );
  record('told', Rules.promptNote('nova'));
  record('sentences', db.settings.botRules.map(Rules.sentence));
  use(...Array.from({ length: 70 }, (_, i) => rule(`r${i}`, 'ask', m, { words: `Rule ${i}` })));
  assert.equal(Rules.promptNote('nova').split('\n').length, 62);
});
