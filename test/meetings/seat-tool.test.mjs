import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import { act, FAKE_CLAUDE, toolsOf } from '../helpers/bot-tools.mjs';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { startFakeNotch } from '../helpers/fake-notch-app.mjs';
import { until } from '../helpers/talk.mjs';

const HOUR = 3600_000;
const LINK = 'https://meet.google.com/abc-defg-hij';
let brok;
let notch;
const today = async () => (await act(brok, 'meet-home')).today;

before(async () => {
  notch = await startFakeNotch();
  const start = Date.now() + HOUR;
  const event = title => ({ title, start, end: start + HOUR, attendees: ['Mara'] });
  notch.answers['/pim'] = () => [{ ...event('Call with the printer'), location: LINK }, event('Lunch')];
  brok = await startBrok(9852, TEAM, { ...notch.settings, BROK_CLAUDE: FAKE_CLAUDE }, { deepgramKey: 'x' });
  notch.letIn();
  await act(brok, 'meet-settings', { calendar: true });
  await until(async () => (await today()).length === 2, 'the calendar was read');
});
after(async () => {
  await brok?.stop();
  notch?.stop();
});

test('Brok takes a seat when told in the chat, other Bots cannot', async () => {
  const lead = await toolsOf(brok, 'brok');
  const nova = await toolsOf(brok, 'nova');
  const ask = { meeting: 'printer', seat: 'listen' };
  assert.match(await nova.call('meeting_seat', ask), /Only Brok/);
  assert.match(await lead.call('meeting_seat', { seat: 'away' }), /Lunch \(me\)/);
  const seatOf = async () => (await today()).find(({ title }) => title.includes('printer')).seat;
  assert.equal(await seatOf(), 'me');
  assert.match(await lead.call('meeting_seat', ask), /Saved for Call with the printer/);
  assert.equal(await seatOf(), 'listen');
});

test('without a call link Brok says it cannot go', async () => {
  const lead = await toolsOf(brok, 'brok');
  assert.match(await lead.call('meeting_seat', { meeting: 'lunch', seat: 'away' }), /link/i);
});
