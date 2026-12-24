import fs from 'node:fs';
import path from 'node:path';
import * as Box from '../box.mjs';
import { Tab } from '../typelogin.mjs';
import * as Page from './page.mjs';
import { readAnswer } from './answer.mjs';
import { BASE, HOSTS, IS_TEST, postUrl } from './links.mjs';

const CREATE_POST = /\/(CreateTweet|CreateNoteTweet)(\?|$)/;
const GONE = 'The post was deleted, or you may no longer see it.';
const BUTTON_OFF = 'X kept its Post button switched off.';
const DROPPED = 'The connection dropped while posting.';

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const pause = ms => sleep(IS_TEST ? ms * 0.08 : ms);

async function waitFor(check, { ms, every = 400 }) {
  const end = Date.now() + ms;
  do {
    const value = await check();
    if (value) return value;
    await sleep(every);
  } while (Date.now() < end);
  return null;
}

export class PostStopped extends Error {
  constructor(why, text, details = {}) {
    super(text);
    this.why = why;
    this.text = text;
    Object.assign(this, details);
  }
}

const inPage = async (tab, fn, ...args) => (await tab.run(fn, ...args)).value;

async function look(tab) {
  const view = await inPage(tab, Page.look);
  if (!HOSTS.includes(view.host))
    throw new PostStopped('fail', 'The page moved to another website, so Brok stopped.');
  return view;
}

async function lookSafely(tab) {
  const view = await look(tab);
  if (view.checkpoint) throw new PostStopped('check', 'X wants to know it is you.');
  if (view.signedOut) throw new PostStopped('out', 'You are signed out of X.');
  return view;
}

function recordAnswers(tab) {
  const requests = [];
  const bodies = new Map();
  tab.onEvent = (method, event) => {
    if (method === 'Network.requestWillBeSent') {
      if (event.request.method === 'POST' && CREATE_POST.test(event.request.url))
        requests.push(event.requestId);
      return;
    }
    if (!requests.includes(event.requestId)) return;
    if (method === 'Network.loadingFailed') bodies.set(event.requestId, null);
    if (method === 'Network.loadingFinished')
      tab.send('Network.getResponseBody', { requestId: event.requestId }).then(
        ({ body, base64Encoded }) =>
          bodies.set(event.requestId, base64Encoded ? Buffer.from(body, 'base64').toString() : body),
        () => bodies.set(event.requestId, null),
      );
  };
  return {
    started: () => requests.length,
    answer: index => (bodies.has(requests[index]) ? { body: bodies.get(requests[index]) } : null),
  };
}

const devtools = (port, route, options = {}) =>
  fetch(`http://127.0.0.1:${port}/json/${route}`, { signal: AbortSignal.timeout(8000), ...options });

async function withNewTab(port, url, work) {
  const page = await (await devtools(port, 'new?about:blank', { method: 'PUT' })).json();
  let tab;
  try {
    tab = await Tab.open(port, page);
    const answers = recordAnswers(tab);
    await tab.send('Network.enable');
    await tab.send('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => {});
    await tab.send('Page.navigate', { url });
    await pause(1500);
    return await work(tab, answers);
  } finally {
    tab?.close();
    await devtools(port, `close/${page.id}`).catch(() => {});
  }
}

async function waitUntilLoaded(tab, isReady) {
  let latest = null;
  const view = await waitFor(
    async () => {
      const next = await lookSafely(tab).catch(error => {
        if (error instanceof PostStopped) throw error;
        return null;
      });
      latest = next || latest;
      return next && isReady(next) ? next : null;
    },
    { ms: 25_000 },
  );
  if (!view) throw new PostStopped('fail', latest?.notice || 'X did not finish loading.');
  return view;
}

async function openComposer(tab, to) {
  const isOpen = view => view.gone || view.textBoxes > 0;
  const view = await waitUntilLoaded(
    tab,
    next => next.gone || (next.me && (next.textBoxes > 0 || (to && next.path.includes(to.id)))),
  );
  if (isOpen(view)) return view;
  const later = await waitFor(
    async () => {
      const next = await lookSafely(tab);
      return isOpen(next) ? next : null;
    },
    { ms: 8000 },
  );
  return later || look(tab);
}

async function checkPlace(tab, view, { to, me }) {
  if (to && view.gone) throw new PostStopped('gone', GONE);
  if (me && view.me.toLowerCase() !== me.toLowerCase())
    throw new PostStopped('who', `X is signed in as @${view.me} now, not @${me}.`, { me: view.me });
  if (to) {
    const writer = await inPage(tab, Page.writerOf, to.id);
    if (writer === null) throw new PostStopped('gone', GONE);
    if (writer.toLowerCase() !== to.handle.toLowerCase())
      throw new PostStopped('fail', 'That link belongs to somebody else’s post, so Brok did not reply.');
  }
  if (view.textBoxes) return;
  if (to) throw new PostStopped('closed', 'The writer of that post does not let you reply.');
  throw new PostStopped('fail', 'X did not show the text box.');
}

export const tidyLines = text =>
  String(text || '')
    .replace(/\r/g, '')
    .replace(/\u00a0/g, ' ')
    .split('\n')
    .map(line => line.trimEnd())
    .join('\n')
    .trim();
const writtenIn = async (tab, index) => tidyLines(await inPage(tab, Page.readTextBox, index));

async function write(tab, index, text) {
  if (!(await inPage(tab, Page.focusTextBox, index)))
    throw new PostStopped('fail', 'Brok could not reach the text box on X.');
  if (await writtenIn(tab, index))
    throw new PostStopped('fail', 'There was already something in the text box on X.');

  const lines = tidyLines(text).split('\n');
  for (const [number, line] of lines.entries()) {
    if (number) {
      const opensSuggestions = /(^|\s)[@#$]\w*$/.test(lines[number - 1]);
      if (opensSuggestions) await tab.send('Input.insertText', { text: ' ' });
      await tab.key('Enter', 13);
      await pause(120);
    }
    if (line) await tab.send('Input.insertText', { text: line });
  }
  await pause(500);
  if ((await writtenIn(tab, index)) !== tidyLines(text))
    throw new PostStopped('fail', 'X did not take the words the way you wrote them.');
}

async function clipInBox(agentId, clip, index) {
  if (IS_TEST) return clip;
  const inLibrary = path.relative(Box.LIBRARY, clip);
  if (!inLibrary.startsWith('..') && !path.isAbsolute(inLibrary)) return `/home/box/library/${inLibrary}`;
  const extension = path
    .extname(clip)
    .toLowerCase()
    .replace(/[^.\w]/g, '');
  const target = `/tmp/brok-post-${index}${extension}`;
  const copied = await Box.exec(agentId, ['bash', '-c', `cat > ${target}`], {
    input: fs.readFileSync(clip),
    ms: 120_000,
  });
  if (!copied.ok) throw new PostStopped('fail', 'The clip could not be copied to the Bot’s computer.');
  return target;
}

async function attach(tab, index, file) {
  await tab.send('DOM.enable');
  const frame = await tab.frame();
  const { executionContextId } = await tab.send('Page.createIsolatedWorld', {
    frameId: frame.id,
    worldName: 'brokfile',
  });
  const { result } = await tab.send('Runtime.evaluate', {
    contextId: executionContextId,
    expression: `(${Page.findFileInput})(${Number(index)})`,
  });
  if (!result?.objectId) throw new PostStopped('fail', 'X did not show where to add the clip.');

  const before = await inPage(tab, Page.countAttachments);
  await tab.send('DOM.setFileInputFiles', { files: [file], objectId: result.objectId });
  const loaded = await waitFor(
    async () => {
      const { notice } = await lookSafely(tab);
      if (/not supported|too (long|large|big)|failed/i.test(notice))
        throw new PostStopped('fail', `X refused the clip: ${notice}`);
      return (await inPage(tab, Page.countAttachments)) > before;
    },
    { ms: 90_000 },
  );
  if (!loaded) throw new PostStopped('fail', 'The clip did not load on X.');
}

async function fillIn(tab, posts, files) {
  for (const [index, post] of posts.entries()) {
    if (index) {
      await inPage(tab, Page.addThreadPost);
      if (!(await waitFor(() => inPage(tab, Page.hasTextBox, index), { ms: 6000 })))
        throw new PostStopped('fail', 'X did not open the next post of the thread.');
    }
    if (post.text) await write(tab, index, post.text);
    if (files[index]) await attach(tab, index, files[index]);
    await pause(900);
  }
  const canPress = () => inPage(tab, Page.postButton, false);
  if (!(await waitFor(canPress, { ms: files.some(Boolean) ? 120_000 : 8000 })))
    throw new PostStopped('fail', BUTTON_OFF);
  for (const [index, post] of posts.entries())
    if ((await writtenIn(tab, index)) !== tidyLines(post.text))
      throw new PostStopped('fail', 'The words on X changed before they went out.');
}

async function pressAndWait(tab, answers, amount) {
  const ids = [];
  let pressed = true;
  try {
    pressed = await inPage(tab, Page.postButton, true);
    if (!pressed) throw new PostStopped('fail', BUTTON_OFF);
    if (!(await waitFor(answers.started, { ms: 12_000, every: 200 }))) {
      const { notice } = await lookSafely(tab);
      throw new PostStopped('fail', notice || 'X did not take the click, so nothing was posted.');
    }
    for (let index = 0; index < amount; index++) {
      const received = await waitFor(() => answers.answer(index), { ms: 45_000, every: 200 });
      const answer = readAnswer(received?.body);
      if (answer.unsure) throw new PostStopped('unsure', DROPPED);
      if (!answer.id) throw new PostStopped(answer.why, answer.text);
      ids.push(answer.id);
    }
    return ids;
  } catch (error) {
    if (error instanceof PostStopped) throw Object.assign(error, { ids });
    throw pressed
      ? new PostStopped('unsure', DROPPED, { ids })
      : new PostStopped('fail', 'X did not answer.');
  }
}

export async function publish(agentId, port, { to, posts, me, onSending = () => {} }) {
  const files = [];
  for (const [index, post] of posts.entries())
    files.push(post.clip ? await clipInBox(agentId, post.clip, index) : '');

  return withNewTab(port, to ? to.url : `${BASE}/compose/post`, async (tab, answers) => {
    await tab.send('Page.bringToFront');
    const view = await openComposer(tab, to);
    await checkPlace(tab, view, { to, me });
    await fillIn(tab, posts, files);
    await lookSafely(tab);
    if (answers.started()) throw new PostStopped('unsure', 'Something was already going out.');
    onSending();
    const ids = await pressAndWait(tab, answers, posts.length);
    await pause(1200);
    return { ids, me: view.me };
  });
}

export const readNumbers = (port, handle, id) =>
  withNewTab(port, postUrl(handle, id), async tab => {
    await waitUntilLoaded(tab, view => view.gone || view.path.includes(id));
    return waitFor(async () => ((await look(tab)).gone ? { gone: true } : inPage(tab, Page.numbersOf, id)), {
      ms: 12_000,
    });
  });

const isOnX = page => {
  try {
    return page.type === 'page' && HOSTS.includes(new URL(page.url).hostname);
  } catch {
    return false;
  }
};

export async function signedInAs(port) {
  const pages = await (await devtools(port, 'list')).json();
  for (const page of pages.filter(isOnX).slice(0, 4)) {
    const tab = await Tab.open(port, page).catch(() => null);
    if (!tab) continue;
    const view = await inPage(tab, Page.look).catch(() => null);
    tab.close();
    if (/^\w{1,20}$/.test(view?.me || '')) return view.me;
  }
  return '';
}
