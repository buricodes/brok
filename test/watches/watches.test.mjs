import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { startBrok, TEAM } from '../helpers/brok.mjs';
import { act, FAKE_CLAUDE, saved, toolsOf } from '../helpers/bot-tools.mjs';
import { useRecording } from '../helpers/recording.mjs';
import { until } from '../helpers/talk.mjs';
import { startWatchedSite } from '../helpers/watched-site.mjs';

const steady = text =>
  text
    .replace(/outside_content_\w{8}/g, 'outside_content_TAG')
    .replace(/\b(wd|w|e|al|in)_[a-z0-9]{10,}/g, '$1_ID')
    .replace(/\b\d{13}(\.\d+)?\b/g, '1')
    .replace(/\d\d\/\d\d\/\d{4}, \d\d:\d\d:\d\d/g, 'A TIME');
const same = useRecording(path.join(import.meta.dirname, 'watches.json'), steady);
const price = pounds =>
  `<h1>Kettle</h1><p id="price">£${pounds}</p><p>In stock</p><h2 id="note">Sold by Ada</h2>`;
const feed = names =>
  `<?xml version="1.0"?><rss><channel><title>The <![CDATA[news]]></title>${names
    .map(name => `<item><guid>${name}</guid><title>${name} &amp;amp; more</title></item>`)
    .join('')}</channel></rss>`;
const issues = names => JSON.stringify({ issues: names.map(name => ({ id: name, title: `Issue ${name}` })) });
let brok;
let site;
let main;
let nova;

before(async () => {
  site = await startWatchedSite(9628);
  const database = structuredClone(TEAM);
  database.agents.quiet = { id: 'quiet', name: 'Quiet', kind: 1, notify: 'mute' };
  database.transcripts.quiet = [];
  brok = await startBrok(9626, database, {
    BROK_CLAUDE: FAKE_CLAUDE,
    BROK_WATCH_LOCAL: '1',
    BROK_WATCH_AGAIN: '30',
    BROK_WATCH_TICK: '600000',
  });
  main = await toolsOf(brok, 'brok');
  nova = await toolsOf(brok, 'nova');
});
after(async () => {
  await brok?.stop();
  site?.stop();
});

const rowsOf = async id =>
  (await (await brok.get(`/brok/app/rows?agent=${id}`)).json()).rows.map(row => row.b);
const lastRow = async (id, type) => (await rowsOf(id)).findLast(row => row.message?.type === type)?.message;
const draft = (link, agentId = 'nova') => act(brok, 'watch-draft', { agentId, link });
const watch = async (link, change = {}, agentId = 'nova') => {
  const { id, error } = await draft(link, agentId);
  assert.equal(error, undefined);
  if (Object.keys(change).length) {
    const changed = await act(brok, 'watch-draft-set', { id, ...change });
    assert.equal(changed.error, undefined);
  }
  return (await act(brok, 'watch-start', { id })).watch;
};
const look = async ({ id }) => act(brok, 'watch-now', { id });
const alerts = async () => (await (await brok.get('/brok/alerts')).json()).alerts;
const inbox = async () => (await (await brok.get('/brok/inbox')).json()).items;

test('a draft shows the parts of a page and what can be watched for', async () => {
  const link = site.show('/shop', price('1,099.00'));
  const made = await draft(link);
  same('a draft of a page', made);
  const pick = change => act(brok, 'watch-draft-set', { id: made.id, ...change });
  same('the price', await pick({ part: '#price' }));
  same('under a price', await pick({ is: 'below', value: '£900' }));
  same('without a number', await pick({ is: 'below', value: 'cheap' }));
  same('has nothing', await pick({ is: 'has', value: ' ' }));
  same('an unknown choice', await pick({ is: 'odd' }));
  same('a part that is not there', await pick({ part: '#gone' }));
  same('short words', await pick({ part: '#note', is: 'lacks', value: 'Ada' }));
  same(
    'how often, for whom and why',
    await pick({ every: 1, agentId: 'brok', then: ' Check ', name: 'Kettle' }),
  );
  same('the whole page again', await pick({ part: '', every: 99999 }));
  same('no thanks', await act(brok, 'watch-no', { id: made.id }));
  same('after no thanks', await pick({ every: 5 }));
  same('an unknown draft', await act(brok, 'watch-no', { id: 'wd_gone' }));
  same('starting an unknown draft', await act(brok, 'watch-start', { id: 'wd_gone' }));
});

test('links that cannot be watched', async () => {
  site.show('/file', 'x', { type: 'application/pdf' });
  site.show('/broken', 'x', { status: 500 });
  site.show('/wall', '<p>Checking your browser</p>');
  site.show('/members', '<input type="password">');
  site.show('/moved', '', { location: '/login' });
  site.show('/login', '<p>Hello</p>');
  site.show('/drop', '', { drop: true });
  for (const address of ['/gone', '/file', '/broken', '/wall', '/moved', '/drop'])
    same(`draft of ${address}`, await draft(site.url + address));
  same('draft of a page with a password', await draft(`${site.url}/members`));
  same('draft of no link', await draft('ftp://x.example'));
  same('draft for nobody', await draft(site.url, 'gone'));
});

test('a price is told when it falls below the chosen one', async () => {
  const link = site.show('/fall', price('100'));
  const started = await watch(link, { part: '#price', is: 'below', value: 80 });
  same('a watch', started);
  same('stored', (await until(() => saved().watches?.[started.id] && saved(), 'saved')).watches[started.id]);
  same('nothing changed', await look(started));
  site.show('/fall', price('90'));
  same('a change that is not told', await look(started));
  site.show('/fall', price('70'));
  same('a change that is told', await look(started));
  same('its card', await lastRow('nova', 'watch-change'));
  same('its alert', (await alerts()).at(-1));
  same('its inbox item', (await inbox())[0]);
  site.show('/fall', price('60'));
  const told = (await rowsOf('nova')).length;
  same('still below', await look(started));
  assert.equal((await rowsOf('nova')).length, told);
  same('the draft card', (await act(brok, 'watch-start', { id: 'wd_gone' })).error);
});

test('a change that is gone at the second look is nothing', async () => {
  const link = site.show('/blink', price('100'));
  const started = await watch(link, { part: '#price' });
  site.show('/blink', price('1'));
  const seen = site.asked.length;
  const looking = look(started);
  await until(() => site.asked.length > seen, 'the first look');
  site.show('/blink', price('100'));
  same('a blink', await looking);
});

test('changes in words, up and down', async () => {
  const link = site.show('/words', price('100'));
  const lacks = await watch(link, { part: '#note' });
  const page = await watch(link, {});
  const higher = await watch(link, { part: '#price', is: 'higher' });
  site.show('/words', `<h1>Kettle</h1><p id="price">£120</p><h2 id="note">Sold out<br>Sorry</h2>`);
  same('words of a part', await look(lacks));
  same('words of a page', await look(page));
  same('the card for a page', await lastRow('nova', 'watch-change'));
  same('it went up', await look(higher));
  site.show('/words', '<h1>Kettle</h1><p id="price">Ask us</p>');
  same('no number, first time', await look(higher));
  same('no number, second time', await look(higher));
  same('the part is lost', await look(lacks));
  same('the part is still lost', await look(lacks));
  same('the alert for a problem', (await alerts()).at(-1));
  site.show('/words', price('130'));
  same('it is there again', await look(higher));
});

test('lists and feeds tell only what is new', async () => {
  const list = site.show('/issues.json', issues(['1']), { type: 'application/json', body: issues(['1']) });
  const rss = site.show('/feed', '', { type: 'text/xml', body: feed(['One']) });
  same('a draft of a list', await draft(list));
  same('a draft of a feed', await draft(rss));
  const [onList, onFeed] = [await watch(list), await watch(rss)];
  site.show('/issues.json', '', { type: 'application/json', body: issues(['2', '3', '1']) });
  site.show('/feed', '', { type: 'text/xml', body: feed(['Two', 'One']) });
  same('new on the list', await look(onList));
  same('the card for two new things', await lastRow('nova', 'watch-change'));
  same('new in the feed', await look(onFeed));
  site.show('/feed', '', { type: 'text/xml', body: feed(['One']) });
  same('one less in the feed', await look(onFeed));
  site.show('/feed', '', { type: 'text/xml', body: feed(['Two', 'One']) });
  same('back in the feed', await look(onFeed));
});

test('a page that asks to sign in, is blocked or has gone', async () => {
  const link = site.show('/later', price('100'));
  const started = await watch(link);
  site.show('/later', '', { location: '/login' });
  same('it wants a sign in', await look(started));
  site.show('/later', '', { status: 429 });
  same('it is blocked once', await look(started));
  same('it is blocked twice', await look(started));
  delete site.pages['/later'];
  same('it is gone', await look(started));
  site.show('/later', '', { drop: true });
  for (const turn of [1, 2, 3]) same(`no answer, turn ${turn}`, await look(started));
  site.show('/later', price('100'));
  same('all is well again', await look(started));
});

test('at most six times an hour', async () => {
  const link = site.show('/often', price('1'));
  const started = await watch(link, { part: '#price', is: 'any' }, 'quiet');
  for (let turn = 2; turn < 9; turn++) {
    site.show('/often', price(turn));
    await look(started);
  }
  const cards = (await rowsOf('quiet')).filter(row => row.message?.type === 'watch-change');
  assert.equal(cards.length, 6);
  assert.ok((await alerts()).every(alert => alert.botId !== 'quiet'));
  await until(() => saved().watches?.[started.id]?.looks.length === 8, 'all looks are kept');
  assert.equal(saved().watches[started.id].seen.text, '£7');
});

test('a watch can be changed, paused and removed', async () => {
  const { id } = await watch(site.show('/change', price('50')), { part: '#price' });
  const set = change => act(brok, 'watch-set', { id, ...change });
  same('under 60', await set({ is: 'below', value: '60' }));
  await until(() => saved().watches?.[id]?.cond.is === 'below', 'saved');
  assert.equal(saved().watches[id].seen.met, true);
  same('other wishes', await set({ every: 0, then: ' Look ', name: 'Kettle', agentId: 'brok' }));
  same('paused', await set({ on: false }));
  same('nobody', await set({ agentId: 'gone', on: true }));
  same('a wrong wish', await set({ is: 'above', value: 'x' }));
  same('removed', await act(brok, 'watch-remove', { id }));
  same('removed twice', await act(brok, 'watch-remove', { id }));
  for (const name of ['watch-set', 'watch-now', 'watch-signin'])
    same(`${name} when it is gone`, await act(brok, name, { id }));
  assert.ok(!(await act(brok, 'watches')).list.some(watched => watched.id === id));
});

test('the Bot starts work when it was asked to', async () => {
  const started = await watch(site.show('/work', price('50')), {
    part: '#price',
    then: 'Find a cheaper shop',
    name: 'Kettle',
  });
  site.show('/work', price('40'));
  same('work begins', await look(started));
  same('the card says so', await lastRow('nova', 'watch-change'));
  const heard = () =>
    fs
      .readFileSync(process.env.FAKE_CLAUDE_LOG, 'utf8')
      .split('\n')
      .filter(line => line.includes('heard') && line.includes('Find a cheaper shop'));
  same('what the Bot hears', JSON.parse((await until(() => heard()[0] && heard(), 'it is heard'))[0]).heard);
  await until(() => (saved().agents.nova.routineNotes || []).some(note => note.name === 'Kettle'), 'noted');
  await brok.post('/brok/bots/set', { id: 'nova', paused: true });
  site.show('/work', price('30'));
  same('work while paused', await look(started));
  same('the card while paused', await lastRow('nova', 'watch-change'));
  await brok.post('/brok/bots/set', { id: 'nova', paused: false });
});

test('Bots offer, list and change what they watch', async () => {
  const link = site.show('/tool', price('75'));
  same('nothing to watch', await nova.call('watch_for', { from: 'ada@example.com' }));
  same(
    'offered',
    await nova.call('watch_for', {
      link,
      part: '£75',
      tell_when: 'below',
      value: '60',
      every_minutes: 10,
      then: 'Tell me',
    }),
  );
  same('the card of an offer', await lastRow('nova', 'watch-ask'));
  const { id } = (await lastRow('nova', 'watch-ask')).draft;
  same('words that are not there', await nova.call('watch_for', { link, part: 'Free gift' }));
  same('a wrong link', await nova.call('watch_for', { link: 'http://' }));
  same('started from the card', await act(brok, 'watch-start', { id }));
  same('the card after the start', await lastRow('nova', 'watch-ask'));
  same('started twice', await act(brok, 'watch-start', { id }));
  const [mine] = (await act(brok, 'watches', { agentId: 'nova' })).list;
  assert.equal(mine.name, 'Price of 127.0.0.1');
  same('paused by the Bot', await nova.call('change_watch', { id: mine.id, on: false }));
  same(
    'changed by the main Bot',
    await main.call('change_watch', { id: mine.id, tell_when: 'lower', every_minutes: 1440 }),
  );
  same('of somebody else', await nova.call('change_watch', { id: 'w_gone' }));
  for (const watched of (await act(brok, 'watches')).list)
    if (watched.id !== mine.id) await act(brok, 'watch-remove', { id: watched.id });
  same('the list of a Bot', await nova.call('list_watches'));
  same('the list of the main Bot', await main.call('list_watches'));
  same('stopped by the Bot', await nova.call('change_watch', { id: mine.id, stop: true }));
  same('an empty list', await nova.call('list_watches'));
});

test('no more than sixty', async () => {
  const link = site.show('/many', '<p>Hello</p>', { type: 'text/plain', body: 'Hello' });
  const { id } = await draft(link);
  await act(brok, 'watch-start', { id });
  const { list } = await act(brok, 'watches');
  for (let count = list.length; count < 60; count++) await watch(link);
  same('one too many', await draft(link));
  assert.equal((await act(brok, 'watches')).list.length, 60);
});
