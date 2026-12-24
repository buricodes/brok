const itemFromDrop = require('./dropped.cjs');
const createDragWatch = require('./drag.cjs');
const createUnder = require('./under.cjs');

const SENT_MS = 2600;
const SLOW_MS = 260;
const WAIT_MS = 20_000;
const FINDER = 'com.apple.finder';

module.exports = function createSend({
  kit,
  kitLater,
  base,
  log,
  screen,
  display,
  pictures,
  isBrowser,
  isOffLimits,
  dropEnabled,
  titleOf,
  notch,
  holdNotch,
  openChat,
}) {
  const under = createUnder({ kitLater, takePicture: pictures.takePart, isBrowser });
  const state = { window: null, offer: null, inNotch: false, turn: 0, from: null, sentTimer: null };

  async function post(route, body) {
    const answer = await fetch(base + route, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(WAIT_MS),
    });
    const read = await answer.json();
    if (!answer.ok || read.error) throw new Error(read.error || 'Brok did not answer');
    return read;
  }
  const plainWords = error =>
    /fetch failed|aborted|timeout/i.test(error.message)
      ? 'Brok is not answering right now. Try again in a moment.'
      : error.message;

  function toNotch(view) {
    clearTimeout(state.sentTimer);
    notch(view);
  }

  async function show(item, { at, inNotch = false, botId = '' }) {
    const turn = ++state.turn;
    const busy = setTimeout(() => {
      if (turn === state.turn && !inNotch) state.window.pill({ state: 'busy', text: 'Getting it' });
    }, SLOW_MS);
    try {
      const offer = await post('/brok/send/offer', item);
      if (turn !== state.turn) return;
      state.offer = offer;
      state.inNotch = inNotch;
      if (botId) offer.pick = botId;
      state.window.card({ offer, inNotch }, at);
    } catch (error) {
      log('send: ' + error.message);
      if (turn !== state.turn) return;
      if (inNotch) toNotch({ mode: 'failed', text: plainWords(error) });
      else state.window.pill({ state: 'bad', text: plainWords(error) });
    } finally {
      clearTimeout(busy);
    }
  }

  async function finderFiles(found, app) {
    const { files } = await kitLater('chosenFiles', { pid: app.pid }).catch(() => ({ files: [] }));
    return found.file && !files.includes(found.file) ? [found.file] : files;
  }

  async function itemFromMenu({ app, title, raw, looked }) {
    const found = await looked;
    const from = { app: app.name, title: found.page?.title || title, pageUrl: found.page?.url || '' };
    if (raw.trim()) return { ...from, kind: 'text', text: raw };
    if (app.bundleId === FINDER) {
      const paths = await finderFiles(found, app);
      if (paths.length) return { ...from, kind: 'files', paths };
    }
    const item = await under.itemFrom(found, app, title);
    if (item) return item;
    const shot = found.secure ? '' : await pictures.takeWindow(found).catch(() => '');
    if (!shot) throw new Error('There is nothing here to send. Select something first.');
    return { ...from, kind: 'screen', name: title || app.name, shot };
  }

  async function fromMenu(job) {
    try {
      await show(await itemFromMenu(job), { at: job.at });
    } catch (error) {
      state.window.pill({ state: 'bad', text: error.message });
    }
  }

  const drags = createDragWatch({
    kit,
    screen,
    display,
    enabled: dropEnabled,
    blocked: () => (state.inNotch && state.offer) || isOffLimits(kit('front').bundleId),
    started(at) {
      const app = kit('front');
      state.from = { app: app.name, title: titleOf(), found: under.find(at, app) };
    },
    near() {
      holdNotch(true);
      toNotch({ mode: 'drop' });
    },
    away() {
      holdNotch(false);
      toNotch({ mode: 'dropEnd' });
    },
  });

  function readDrop(given) {
    try {
      return itemFromDrop(given);
    } catch (error) {
      log('drop: ' + error.message);
      return null;
    }
  }
  function fails(text) {
    toNotch({ mode: 'failed', text });
    drags.dropped();
  }
  async function dropped({ botId, ...given }) {
    const from = state.from || { app: '', title: '', found: {} };
    const item = readDrop(given);
    holdNotch(false);
    if (!item) return fails('That cannot be sent to a Bot.');
    toNotch({ mode: 'card', height: 0 });
    drags.dropped();
    const { page = {} } = await from.found;
    const place = { app: from.app, title: page.title || from.title, pageUrl: page.url || '' };
    await show({ ...place, ...item }, { inNotch: true, botId });
  }

  const actions = {
    async sendGo({ botId, words }) {
      const { offer, inNotch } = state;
      if (!offer) return;
      const bot = offer.bots.find(one => one.id === botId);
      try {
        const { messageId, busy } = await post('/brok/send', { id: offer.id, botId, words });
        state.offer = null;
        state.window.sent({ bot, messageId, busy, inNotch });
        if (!inNotch) return;
        toNotch({ mode: 'sent', bot, busy });
        state.sentTimer = setTimeout(() => toNotch(null), SENT_MS);
      } catch (error) {
        log('send: ' + error.message);
        state.window.cardFault(plainWords(error));
      }
    },
    sendClose() {
      state.turn++;
      state.offer = null;
      state.window.hide();
      if (state.inNotch) toNotch(null);
      state.inNotch = false;
    },
    sendSize({ height }) {
      if (state.inNotch && state.offer) toNotch({ mode: 'card', height });
    },
    sendOpen({ botId, messageId }) {
      state.window.hide();
      post('/brok/send/opened', { messageId }).catch(() => {});
      openChat(botId);
    },
  };

  return { actions, look: under.find, fromMenu, dropped, use: window => (state.window = window) };
};
