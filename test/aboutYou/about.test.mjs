import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { startBrok } from '../helpers/brok.mjs';
import { act, FAKE_CLAUDE, lastCard, saved, toolsOf } from '../helpers/bot-tools.mjs';
import { startFakeNotch } from '../helpers/fake-notch-app.mjs';
import { until } from '../helpers/talk.mjs';

const ME = {
  name: 'Sam Keller',
  phones: [{ label: 'mobile', value: '+41 79 000 00 00' }],
  emails: [
    { label: 'work', value: 'sam@studio.example' },
    { label: 'home', value: 'sam@example.com' },
  ],
  addresses: ['Lindenweg 8, Zurich'],
  birthday: '--03-04',
};
let brok;
let notch;
let nova;
const lineOf = (answer, label) => answer.lines.find(line => line.label === label);

before(async () => {
  notch = await startFakeNotch();
  brok = await startBrok(9864, undefined, { ...notch.settings, BROK_CLAUDE: FAKE_CLAUDE });
  notch.letIn();
  nova = await toolsOf(brok, 'nova');
});
after(async () => {
  await brok?.stop();
  notch?.stop();
});

test('starts with the name and only for the main Bot', async () => {
  const answer = await act(brok, 'about-you');
  const { value, bots } = lineOf(answer, 'Name');
  assert.deepEqual([value, bots], ['Sam', ['brok']]);
  assert.match(await nova.call('about_user', {}), /shares nothing with you/);
});

test('a Bot reads only the lines it may use', async () => {
  await act(brok, 'about-write', { id: 'mobile', value: ' +41 79 1 ' });
  await act(brok, 'about-write', { id: 'home', value: 'Secret street 1' });
  await act(brok, 'about-allow', { id: 'mobile', bot: 'nova', isAllowed: true });
  assert.equal(await nova.call('about_user', {}), 'Mobile: +41 79 1');
  assert.ok((await act(brok, 'about-write', { id: 'mobile', value: 'x'.repeat(400) })).error);
  assert.ok((await act(brok, 'about-write', { id: 'nobody', value: 'x' })).error);
});

test('a private line does not reach the other Bots as a memory', async () => {
  const answer = await nova.call('remember', { fact: 'Home is secret Street 1.', userAsked: true });
  assert.match(answer, /Not saved/);
  assert.match(await nova.call('remember', { fact: 'Likes window seats', userAsked: true }), /Remembered/);
});

test('a form comes filled in, never with a line the Bot may not use', async () => {
  const asking = nova.call('ask_form', {
    title: 'A few details',
    picture: 'javascript:alert(1)',
    button: 'Send it',
    fields: [
      { id: 'tel', label: 'Phone', type: 'tel', about: 'mobile' },
      { id: 'where', label: 'Address', about: 'Home' },
      { id: 'time', label: 'Time', value: '20:00', source: 'You said it' },
      { id: 'pw', label: 'Password', type: 'password', value: 'known' },
    ],
  });
  await until(async () => await lastCard(brok, 'nova', 'user-form'), 'the form is there');
  const { id, message } = await lastCard(brok, 'nova', 'user-form');
  const { fields, picture, button } = message.formRequest;
  assert.deepEqual(
    fields.map(({ defaultValue, source }) => [defaultValue, source]),
    [
      ['+41 79 1', 'About you'],
      [undefined, undefined],
      ['20:00', 'You said it'],
      [undefined, undefined],
    ],
  );
  assert.deepEqual([picture, button], [undefined, 'Send it']);
  await act(brok, 'form', { agentId: 'nova', entryId: id, values: { tel: '+41 79 1', time: '21:00' } });
  assert.equal(await asking, 'User submitted:\nPhone: +41 79 1\nTime: 21:00');
});

test(
  'Contacts fills what is empty and leaves what was written',
  { skip: process.platform !== 'darwin' },
  async () => {
    notch.answers['/pim'] = () => [ME];
    const answer = await act(brok, 'about-contacts');
    assert.deepEqual(notch.asked.at(-1), ['/pim', { op: 'contacts', args: { me: true } }]);
    assert.equal(answer.added, 4);
    for (const [label, value] of [
      ['Name', 'Sam Keller'],
      ['Private email', 'sam@example.com'],
      ['Work email', 'sam@studio.example'],
      ['Mobile', '+41 79 1'],
      ['Birthday', '4 March'],
      ['Home', 'Secret street 1'],
    ])
      assert.equal(lineOf(answer, label).value, value);
    notch.answers['/pim'] = () => [];
    assert.match((await act(brok, 'about-contacts')).error, /which card is yours/);
  },
);

test('a line is added and taken away', async () => {
  const { lines } = await act(brok, 'about-add');
  const { id, bots } = lines.at(-1);
  assert.deepEqual(bots, ['brok']);
  const after = await act(brok, 'about-remove', { id });
  assert.equal(after.lines.length, lines.length - 1);
  await until(() => saved().settings.aboutYou?.length === after.lines.length, 'it is kept');
});
