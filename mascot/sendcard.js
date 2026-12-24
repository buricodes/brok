window.SendCard = (() => {
  const ICONS = 'http://127.0.0.1:8799/brok/day/icon?k=';
  const OUT = 'cubic-bezier(.23,1,.32,1)';
  const SPRING = 'cubic-bezier(.34,1.45,.5,1)';
  const LONGEST_FLIGHT_MS = 1000;
  const CROSS =
    '<svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true"><path d="M2.5 2.5l7 7M9.5 2.5l-7 7"/></svg>';
  const PAGE =
    '<span class="plain" aria-hidden="true"><svg width="22" height="26" viewBox="0 0 22 26" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M3 2h10l6 6v16H3z M13 2v6h6"/></svg></span>';
  const escape = value =>
    String(value ?? '').replace(
      /[&<>"]/g,
      c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c],
    );
  const isCalm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  const animate = (element, frames, options) =>
    isCalm()
      ? { finished: Promise.resolve() }
      : element.animate(frames, { easing: OUT, fill: 'backwards', ...options });
  const face = bot =>
    `<span class="kf" data-fk="${escape(bot.id)}">${window.BrokFaces?.svgFor(bot, bot.main ? bot.id : '') || ''}</span>`;

  let card = null;

  function pictures(offer) {
    const shown = offer.pictures.map(url => `<img class="ph" src="${escape(url)}" alt="">`).join('');
    if (shown) return offer.pictures.length > 1 ? `<span class="st">${shown}</span>` : shown;
    return offer.kind === 'link'
      ? `<span class="plain"><img src="${ICONS}${encodeURIComponent(offer.from.what)}" alt=""></span>`
      : PAGE;
  }
  function source({ app, what }) {
    if (!app && !what) return '';
    const icon = app ? `<img src="${ICONS}${encodeURIComponent(app)}" alt="${escape(app)}">` : '';
    return `<small>${icon}<span>${escape(what || app)}</span></small>`;
  }
  const itemHtml = offer =>
    offer.kind === 'text'
      ? `<div class="it"><p class="ex">“${escape(offer.text)}”</p>${source(offer.from)}</div>`
      : `<div class="it">${pictures(offer)}<div><b>${escape(offer.name)}</b>${source(offer.from)}</div></div>`;

  function cardHtml(offer) {
    const bots = offer.bots
      .map(
        bot =>
          `<button type="button" role="radio" data-bot="${escape(bot.id)}" aria-label="${escape(bot.name)}" title="${escape(bot.name)}"${bot.paused ? ' class="asleep"' : ''}>${face(bot)}</button>`,
      )
      .join('');
    const ideas = offer.ask.map(words => `<button type="button" data-say>${escape(words)}</button>`).join('');
    return `<div class="shead"><h1><span>Send to</span><b></b></h1><button type="button" class="x" aria-label="Close">${CROSS}</button></div>
      <div class="bots${offer.bots.length > 6 ? ' many' : ''}" role="radiogroup" aria-label="Which Bot">${bots}</div>
      ${itemHtml(offer)}
      <input id="words" maxlength="2000" spellcheck="true">
      <div class="sg">${ideas}</div>
      <div class="ft"><button class="go"></button><small role="status"></small></div>`;
  }

  const chosen = () => card.offer.bots.find(bot => bot.id === card.botId);
  function choose(botId, moved) {
    if (!card || (moved && card.botId === botId)) return;
    card.botId = botId;
    const bot = chosen();
    const { form, words, status } = card;
    for (const button of form.querySelectorAll('[data-bot]')) {
      const on = button.dataset.bot === botId;
      button.setAttribute('aria-checked', on);
      button.tabIndex = on ? 0 : -1;
    }
    const name = form.querySelector('h1 b');
    name.textContent = bot.name;
    words.placeholder = `What should ${bot.name} do with it?`;
    words.setAttribute('aria-label', words.placeholder);
    form.querySelector('.go').textContent = bot.paused ? 'Wake and send' : 'Send';
    status.className = '';
    status.textContent = bot.busy ? `${bot.name} reads this when its current step ends` : 'or press Return';
    form.querySelector('[aria-checked="true"]')?.scrollIntoView({ block: 'nearest' });
    if (!moved) return;
    animate(
      name,
      [
        { opacity: 0, transform: 'translateY(9px)', filter: 'blur(3px)' },
        { opacity: 1, transform: 'none', filter: 'none' },
      ],
      { duration: 260 },
    );
    animate(
      form.querySelector(`[data-bot="${CSS.escape(botId)}"] .kf`),
      [
        { transform: 'none' },
        { transform: 'translateY(-9px) scale(.94,1.08)' },
        { transform: 'scale(1.08,.92)' },
        { transform: 'none' },
      ],
      { duration: 420 },
    );
  }

  async function giveAway() {
    const { form, botId } = card;
    const item = form.querySelector('.it > :first-child');
    const target = form.querySelector(`[data-bot="${CSS.escape(botId)}"] .kf`);
    const from = item.getBoundingClientRect();
    const to = target.getBoundingClientRect();
    const across = to.x + to.width / 2 - from.x - from.width / 2;
    const down = to.y + to.height / 2 - from.y - from.height / 2;
    form.classList.add('going');
    await animate(
      item,
      [
        { transform: 'none', opacity: 1 },
        {
          transform: `translate(${across * 0.8}px,${down - 26}px) scale(.42) rotate(-8deg)`,
          opacity: 1,
          offset: 0.72,
        },
        { transform: `translate(${across}px,${down}px) scale(.06)`, opacity: 0.4 },
      ],
      { duration: 420, easing: 'cubic-bezier(.5,0,.3,1)', fill: 'forwards' },
    ).finished;
    await animate(
      target,
      [
        { transform: 'none' },
        { transform: 'scale(1.3,.78)' },
        { transform: 'translateY(-7px) scale(.9,1.16)' },
        { transform: 'none' },
      ],
      { duration: 340 },
    ).finished;
  }
  async function submit(event) {
    event.preventDefault();
    if (!card || card.sending) return;
    card.sending = true;
    const mine = card;
    const words = card.words.value.trim();
    await Promise.race([giveAway(), new Promise(resolve => setTimeout(resolve, LONGEST_FLIGHT_MS))]);
    if (mine === card) card.send('sendGo', { botId: card.botId, words });
  }
  function fault(text) {
    if (!card) return;
    card.sending = false;
    card.form.classList.remove('going');
    for (const moving of card.form.getAnimations({ subtree: true })) moving.cancel();
    card.status.className = 'bad';
    card.status.textContent = text;
    card.words.focus();
  }

  function step(event) {
    const by = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!by || !event.target.closest('.bots')) return;
    event.preventDefault();
    const { bots } = card.offer;
    const next = bots[(bots.indexOf(chosen()) + by + bots.length) % bots.length];
    choose(next.id, true);
    card.form.querySelector(`[data-bot="${CSS.escape(next.id)}"]`).focus();
  }
  function press(event) {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.classList.contains('x')) return close();
    if (button.dataset.bot) choose(button.dataset.bot, true);
    if ('say' in button.dataset) card.words.value = button.textContent;
    if (button.dataset.bot || 'say' in button.dataset) card.words.focus({ preventScroll: true });
  }
  function onKey(event) {
    if (event.key === 'Escape') close();
    else step(event);
  }

  function measure() {
    if (card) card.send('sendSize', { height: card.form.offsetHeight });
  }
  function enter(form, inNotch) {
    if (inNotch)
      animate(
        form,
        [
          { opacity: 0, filter: 'blur(4px)' },
          { opacity: 1, filter: 'none' },
        ],
        {
          duration: 220,
          delay: 160,
        },
      );
    else
      animate(
        form,
        [
          { opacity: 0, transform: 'scale(.86)' },
          { opacity: 1, transform: 'none' },
        ],
        {
          duration: 300,
          easing: SPRING,
        },
      );
    form.querySelectorAll('.bots .kf').forEach((element, index) =>
      animate(element, [{ transform: 'translateY(14px) scale(.6)' }, { transform: 'none' }], {
        duration: 340,
        delay: 60 + Math.min(index, 8) * 28,
        easing: SPRING,
      }),
    );
  }

  function open(box, { offer, inNotch, at }, { send, place }) {
    const form = document.createElement('form');
    form.className = `sendcard${inNotch ? ' innotch' : ''}`;
    form.autocomplete = 'off';
    form.setAttribute('role', 'dialog');
    form.setAttribute('aria-label', 'Send to a Bot');
    form.innerHTML = cardHtml(offer);
    card = {
      form,
      offer,
      send,
      words: form.querySelector('#words'),
      status: form.querySelector('.ft small'),
    };
    for (const image of form.querySelectorAll('img')) image.onerror = () => image.remove();
    form.onsubmit = submit;
    form.onclick = press;
    form.onkeydown = onKey;
    box.replaceChildren(form);
    if (inNotch) Object.assign(box.style, { left: '10px', top: '0px' });
    else place(at, form);
    choose(offer.pick, false);
    enter(form, inNotch);
    card.words.focus({ preventScroll: true });
    if (inNotch) measure();
  }
  function close() {
    if (!card) return;
    const { send } = card;
    card = null;
    send('sendClose');
  }

  function sent({ bot, messageId, busy }, send) {
    card = null;
    const pill = document.createElement('div');
    pill.className = 'pill done sentpill';
    pill.setAttribute('role', 'status');
    pill.innerHTML = `<span class="f">${face(bot)}<svg class="tick" viewBox="0 0 13 13"><path pathLength="1" d="M3.5 7l2 2 4-5"/></svg></span><span class="say">${escape(bot.name)} ${busy ? 'reads it next' : 'has it'}</span><button type="button">Open chat</button>`;
    pill.querySelector('button').onclick = () => send('sendOpen', { botId: bot.id, messageId });
    return pill;
  }

  return {
    open,
    close,
    sent,
    fault,
    hasWords: () => !!card && (card.sending || !!card.words.value.trim()),
  };
})();
