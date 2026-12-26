import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { startBrok } from '../helpers/brok.mjs';
import { act, FAKE_CLAUDE, lastCard, saved, toolsOf } from '../helpers/bot-tools.mjs';
import { PIECE, startFakeMaps } from '../helpers/fake-maps.mjs';
import { startFakeNotch } from '../helpers/fake-notch-app.mjs';
import { until } from '../helpers/talk.mjs';

const [BROK_PORT, MAPS_PORT] = [9880, 9884];
const TAVERNA = { name: 'Taverna', address: 'Rua das Flores 71, Lisbon' };
const OPENED = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'brok-handy-')), 'opened');
const opened = () => (fs.existsSync(OPENED) ? fs.readFileSync(OPENED, 'utf8').trim().split('\n') : []);
let brok;
let maps;
let notch;
let nova;
const card = async type => (await lastCard(brok, 'nova', type)) ?? {};

before(async () => {
  maps = await startFakeMaps(MAPS_PORT);
  notch = await startFakeNotch();
  brok = await startBrok(BROK_PORT, undefined, {
    ...maps.settings,
    ...notch.settings,
    BROK_CLAUDE: FAKE_CLAUDE,
    BROK_OPENED: OPENED,
  });
  nova = await toolsOf(brok, 'nova');
});
after(async () => {
  await brok?.stop();
  maps?.stop();
  notch?.stop();
  fs.rmSync(path.dirname(OPENED), { recursive: true, force: true });
});

test('places get their spot, their photo and the way on foot', async () => {
  const said = await nova.call('show_places', {
    places: [
      {
        ...TAVERNA,
        kind: 'Portuguese',
        rating: 4.6,
        times: ['20:00', 'soon', '9:30'],
        phone: '+351 21 000 00 00',
      },
      { name: 'Old Corner', address: 'Unknown lane 1, Lisbon', link: 'javascript:alert(1)' },
    ],
    from: 'Station, Lisbon',
    people: 4,
  });
  assert.match(said, /Taverna: 6 minutes on foot/);
  const { places } = (await card('places-card')).message;
  assert.equal(places.people, 4);
  assert.deepEqual(places.from.spot, { lat: 38.7069, lng: -9.1442 });
  const [first, second] = places.list;
  assert.deepEqual(first.times, ['20:00', '09:30']);
  assert.equal(first.walk.minutes, 6);
  assert.equal(first.walk.metres, 500);
  assert.equal(first.walk.path.length, 2);
  assert.ok(second.spot, 'found by its name when the street is unknown');
  assert.equal(second.link, undefined);
});

test('a place far away has no walk, a lost one is still shown', async () => {
  const said = await nova.call('show_places', {
    places: [
      { name: 'Far', address: 'Porto' },
      { name: 'Nowhere', address: 'No such street, Atlantis' },
    ],
    from: 'Station, Lisbon',
  });
  assert.match(said, /Not found on the map: Nowhere/);
  const { list } = (await card('places-card')).message.places;
  assert.ok(list[0].spot);
  assert.equal(list[0].walk, undefined);
  assert.equal(list[1].spot, undefined);
});

test('the same address is only asked once, and Brok says who it is', async () => {
  const before = maps.asksOf('nominatim.openstreetmap.org').length;
  await nova.call('show_places', { places: [TAVERNA] });
  assert.equal(maps.asksOf('nominatim.openstreetmap.org').length, before);
  assert.match(maps.asked[0].agent, /^BrokDesktop\//);
});

test('places without an address are refused', async () => {
  assert.match(await nova.call('show_places', { places: [{ name: 'Bar' }] }), /full address/);
  assert.match(await nova.call('show_places', { places: [] }), /no places/);
});

test('a piece of the map is kept, and only real pieces are asked for', async () => {
  const piece = '/brok/app/map-piece?z=15&x=15551&y=12549';
  const answers = await Promise.all([brok.get(piece), brok.get(piece)]);
  for (const answer of answers) assert.deepEqual(Buffer.from(await answer.arrayBuffer()), PIECE);
  assert.equal(maps.asksOf('tile.openstreetmap.org').length, 1);
  maps.isAway = true;
  assert.equal((await brok.get(piece)).status, 200);
  maps.isAway = false;
  for (const wrong of ['z=2&x=9&y=0', 'z=2&x=-1&y=0', 'z=99&x=0&y=0', 'z=a&x=b&y=c', 'z=2&x=1.5&y=0', ''])
    assert.equal((await brok.get(`/brok/app/map-piece?${wrong}`)).status, 404);
  assert.equal(maps.asksOf('tile.openstreetmap.org').length, 1);
});

test('the weather is read, shown and can remind', async () => {
  const at = '2099-01-01T18:00';
  const said = await nova.call('show_weather', {
    place: 'Lisbon, Portugal',
    hour: 20,
    remind: { at, text: 'Take a jacket' },
  });
  assert.match(said, /2027-01-01: rain, 10 to 16 degrees, wet between 20:00 and 23:00/);
  const row = await card('weather-card');
  const { weather } = row.message;
  assert.equal(weather.place, 'Lisbon');
  assert.equal(weather.hour, 20);
  assert.equal(weather.days.length, 7);
  assert.equal(weather.days[1].hours.length, 24);
  assert.deepEqual(weather.days[0].hours[20], { temperature: 15, rain: 1.2, sky: 'rain' });

  const press = isWanted => act(brok, 'weather-remind', { agentId: 'nova', id: row.id, isWanted });
  await press(true);
  await until(
    () => Object.values(saved().routines ?? {}).some(each => each.schedule === `@once ${at}`),
    'it is saved',
  );
  const { routine } = (await card('weather-card')).message.weather.reminder;
  assert.ok(routine);
  await press(false);
  assert.equal((await card('weather-card')).message.weather.reminder.routine, undefined);
  await until(() => !saved().routines?.[routine], 'the reminder is gone');
});

test('an unknown town and a reminder in the past are refused', async () => {
  assert.match(await nova.call('show_weather', { place: 'Atlantis' }), /No town called Atlantis/);
  await nova.call('show_weather', { place: 'Lisbon', remind: { at: '2020-01-01T10:00', text: 'Late' } });
  const row = await card('weather-card');
  assert.equal(row.message.weather.reminder, undefined);
  const { error } = await act(brok, 'weather-remind', { agentId: 'nova', id: row.id, isWanted: true });
  assert.match(error, /not in this chat/);
});

test('a plan keeps its words in order and goes into the calendar once', async () => {
  const text = 'You fly TP 941 at 07:25. Lunch is Friday at 12:30.';
  const items = [
    { words: 'TP 941', title: 'TP 941 to Lisbon', time: '7:25' },
    {
      words: 'Friday at 12:30',
      title: 'Lunch',
      address: 'Rua das Flores 71, Lisbon',
      start: '2099-01-02T12:30',
      remind: { at: '2099-01-02T12:00', text: 'Lunch in half an hour' },
    },
  ];
  assert.match(await nova.call('show_plan', { text, items: items.toReversed() }), /same order/);
  await nova.call('show_plan', { text, items });
  const row = await card('plan-card');
  assert.equal(row.message.plan.list[0].time, '07:25');
  assert.ok(row.message.plan.list[1].spot);

  notch.letIn();
  notch.answers['/pim'] = () => ({ calendar: 'Home' });
  const add = place => act(brok, 'plan-calendar', { agentId: 'nova', id: row.id, place });
  assert.match((await add(0)).error, /no day and time/);
  await add(1);
  await add(1);
  const added = notch.asked.filter(([address, given]) => address === '/pim' && given.op === 'addEvent');
  assert.equal(added.length, 1);
  assert.equal(added[0][1].args.end - added[0][1].args.start, 3_600_000);
  assert.equal((await card('plan-card')).message.plan.list[1].isInCalendar, true);

  await act(brok, 'plan-remind', { agentId: 'nova', id: row.id, place: 1, isWanted: true });
  assert.ok((await card('plan-card')).message.plan.list[1].reminder.routine);
});

test('only phone numbers are called', async () => {
  const { error } = await act(brok, 'call-number', { phone: 'x-apple:settings' });
  assert.match(error, /not a phone number/);
  assert.deepEqual(opened(), []);
  await act(brok, 'call-number', { phone: '+351 (21) 000-00' });
  await act(brok, 'call-number', { phone: '+351 21 000 00', isMessage: true });
  assert.deepEqual(opened(), ['tel:+3512100000', 'sms:+3512100000']);
});
