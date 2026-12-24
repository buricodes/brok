(() => {
  const { postLength, lengthLimit, lengthNote, nameOf, uiState, plannedTime } = BrokX;
  const { esc } = Kit;
  const saves = {};
  const targetOf = element => {
    const id = element.closest('.xcard')?.dataset.row;
    const row = rows.get(id);
    const card = row?.b.message.x;
    const itemId = element.dataset.i || element.closest('[data-i]')?.dataset.i;
    return card && { id, card, item: card.items.find(each => each.id === itemId) || null };
  };
  const requestFor = target => ({
    agentId: cur,
    id: target.id,
    item: target.item?.id,
    posts: target.item?.posts.map(each => ({ id: each.id, text: each.text })),
  });
  const saveKey = target => target.id + target.item.id;
  document.addEventListener('input', event => {
    if (event.target.matches?.('[data-xo]')) {
      const target = targetOf(event.target);
      uiState(target.item.id).own = event.target.value;
      clearTimeout(saves.own);
      saves.own = setTimeout(renderChat, 300);
      return;
    }
    const itemId = event.target.dataset?.xf;
    const target = itemId && targetOf(event.target);
    if (!target?.item) return;
    const post = target.item.posts.find(each => each.id === itemId);
    const bot = byId(cur);
    const was = postLength(post.text) > lengthLimit(bot);
    post.text = event.target.value;
    const over = postLength(post.text) > lengthLimit(bot);
    const counter = event.target.closest('.xpo').querySelector('.xct');
    if (counter) {
      counter.textContent = lengthNote(post.text, bot);
      counter.classList.toggle('bad', over);
    }
    if (was !== over) renderChat();
    const request = requestFor(target);
    clearTimeout(saves[saveKey(target)]);
    saves[saveKey(target)] = setTimeout(() => api('x-edit', request).catch(() => {}), 500);
  });
  function addFile(target, post) {
    const picker = Object.assign(document.createElement('input'), {
      type: 'file',
      accept: '.mp4,.mov,.gif,.jpg,.jpeg,.png,.webp',
    });
    const agentId = cur;
    picker.onchange = async () => {
      const file = picker.files[0];
      if (!file) return;
      try {
        const upload = await api('upload-begin', { agentId, name: file.name, size: file.size });
        if (!(await fetch(upload.url, { method: 'PUT', body: file })).ok)
          throw new Error(`Could not add ${file.name}. Try it again.`);
        const done = await api('upload-done', { token: upload.token });
        await api('x-file', { ...requestFor(target), agentId, post, path: done.path, name: file.name });
      } catch (error) {
        toast(error.message);
      }
    };
    picker.click();
  }
  const openLink = link => window.open(link, '_blank', 'noopener');
  const cardElement = cardId => document.querySelector(`.xcard[data-row="${CSS.escape(cardId)}"]`);
  const toggleState = (state, changes) => {
    Object.assign(state, changes);
    renderChat();
  };
  function openNextItem({ id, card, item }) {
    if (card.items.length < 2) return;
    const next = card.items.find(each => each.status === 'edit' && each.id !== item.id);
    uiState(id).open = next?.id || '';
  }

  const VIEW_ACTIONS = {
    open({ id, item }) {
      const list = uiState(id);
      toggleState(list, { was: list.open, open: list.open === item.id ? '' : item.id });
      setTimeout(() => toggleState(list, { was: '' }), 340);
    },
    play: ({ state, value }) => toggleState(state, { play: value }),
    pick: ({ state, post }) => toggleState(state, { pick: state.pick === post ? '' : post }),
    file: ({ target, post }) => addFile(target, post),
    late: ({ state }) => toggleState(state, { later: !state.later, t: state.later ? '' : '20' }),
    time: ({ state, value }) => toggleState(state, { t: value }),
    again: ({ state }) => toggleState(state, { again: true }),
    no({ id, state }) {
      toggleState(state, { no: true });
      cardElement(id)?.querySelector('textarea')?.focus();
    },
    box: () => openTakeover(cur),
    show: ({ item }) => openLink(item.to.url),
    see: ({ item }) => openLink(item.url),
    mine: ({ bot }) => openLink(bot.xMe ? `https://x.com/${bot.xMe}/with_replies` : 'https://x.com'),
    async copy({ item }) {
      await navigator.clipboard.writeText(item.posts.map(each => each.text).join('\n\n'));
      toast('Copied');
    },
  };

  const change = (op, after = () => {}) =>
    async function (context) {
      const { request, post, value } = context;
      await api(op, { ...request, post, path: value || '' });
      after(context);
    };
  const SERVER_ACTIONS = {
    noclip: change('x-clip'),
    clip: change('x-clip', ({ state }) => (state.play = '')),
    less: change('x-less'),
    anyway: change('x-anyway'),
    alone: change('x-alone'),
    undo: change('x-undo', ({ state }) => (state.again = true)),
    skip: change('x-skip', openNextItem),
    more: change('x-more', ({ id }) =>
      setTimeout(() => [...cardElement(id).querySelectorAll('textarea')].at(-1)?.focus(), 80),
    ),
    all: change('x-all', ({ id }) => (uiState(id).open = '')),
    async on({ bot }) {
      await api('x-on', { agentId: cur, on: true });
      bot.xOn = true;
    },
    long: change('x-long', ({ bot }) => (bot.xLong = true)),
    async send(context) {
      const { request, state, item, card } = context;
      const time = plannedTime(item, card);
      await api('x-send', { ...request, at: time || undefined });
      Object.assign(state, { again: false, later: false, play: '' });
      if (time) openNextItem(context);
    },
    async ask({ request, item }) {
      await api('x-ask', request);
      addQuote(`The ${nameOf(item)} for X`, item.posts.map(each => each.text).join(' '), 400);
      $('input').focus();
    },
    async short({ request, state }) {
      toggleState(state, { busy: true });
      try {
        await api('x-short', request);
      } finally {
        state.busy = false;
      }
    },
  };

  document.addEventListener('click', async event => {
    const pressed = event.target.closest('[data-xp]');
    const target = pressed && targetOf(pressed);
    if (!target) return;
    const { id, card, item } = target;
    const { xp: action, p: post, v: value } = pressed.dataset;
    const state = item ? uiState(item.id) : null;
    const context = { id, card, item, target, state, post, value, bot: byId(cur) };
    try {
      if (VIEW_ACTIONS[action]) return await VIEW_ACTIONS[action](context);
      if (item) clearTimeout(saves[saveKey(target)]);
      pressed.disabled = true;
      await SERVER_ACTIONS[action]({ ...context, request: requestFor(target) });
    } catch (error) {
      toast(error.message);
    } finally {
      pressed.disabled = false;
      renderChat();
    }
  });

  const LINK = /https?:\/\/(?:www\.)?(?:x|twitter)\.com\/\w+\/status\/\d+/i;
  const isAboutX = text =>
    !byId(cur)?.room &&
    (LINK.test(text || '') || /\b(?:on|for) (?:X|Twitter)\b|\btweets?\b/.test(text || ''));
  const markBlocks = (html, text, id) =>
    isAboutX(text)
      ? html.replace(
          /<div class="cd([^>"]*)"([^>]* data-plain[\s\S]*?)(<button type="button" data-rich="copy">)/g,
          `<div class="cd say$1"$2<button type="button" data-xm="${esc(id)}">Post on X</button>$3`,
        )
      : html;
  const offerButton = (id, text, file) => {
    const fits = file
      ? /\.(mp4|mov|gif|jpe?g|png|webp)$/i.test(file) &&
        text !== file &&
        (isAboutX(text) ||
          (!byId(cur)?.room && /\b(repl(?:y|ies)|quote|post|tweet|joke)\b/i.test(text || '')))
      : LINK.test(text || '') &&
        !/```/.test(text) &&
        String(text).length < 700 &&
        String(text).match(/https?:/g).length === 1 &&
        String(text).trim().includes('\n');
    return !fits
      ? ''
      : file
        ? `<div class="xof"><button type="button" class="qk" data-xm="${esc(id)}">Post on X</button></div>`
        : `<button type="button" class="mini" data-xm="${esc(id)}">Post on X</button>`;
  };
  let isMaking = false;
  async function makeCard(row, words, pressed) {
    if (isMaking) return;
    isMaking = true;
    const was = pressed?.textContent;
    const agentId = cur;
    if (pressed) {
      pressed.disabled = true;
      pressed.textContent = 'Making a card';
      pressed.classList.add('shim');
    } else toast('Making a card');
    try {
      const { id } = await api('x-make', { agentId, row, words });
      for (let i = 0; i < 30; i++) {
        const element = cardElement(id);
        if (element || cur !== agentId) {
          element?.scrollIntoView({ block: 'center', behavior: Kit.calm() ? 'auto' : 'smooth' });
          break;
        }
        await new Promise(r => setTimeout(r, 100));
      }
    } catch (error) {
      toast(error.message);
    } finally {
      isMaking = false;
      if (pressed) {
        pressed.disabled = false;
        pressed.textContent = was;
        pressed.classList.remove('shim');
      }
    }
  }
  document.addEventListener('click', event => {
    const pressed = event.target.closest('[data-xm]');
    if (pressed)
      makeCard(
        pressed.dataset.xm,
        pressed.closest('.cd') ? Rich.codeText(pressed.closest('.cd')) : '',
        pressed,
      );
  });
  Object.assign(BrokX, { mark: markBlocks, offer: offerButton, can: isAboutX, make: makeCard });
})();
