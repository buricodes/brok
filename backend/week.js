window.BrokWeek = (() => {
  const { esc, paint } = Kit;
  const NUMBERS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
  const PLACEHOLDER = 'I run a small shop and most of my day goes into…';
  const NOBODY = 'I have no Bot for that yet. Start with me, and we make one together.';
  const LONGEST = 600;
  const POLL_MS = 2000;
  const stroke = (d, size, width) =>
    `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const ARROW = stroke('<path d="M4 12h15M13 6l6 6-6 6"/>', 18, 2.4);
  const CHEVRON = stroke('<path d="M5 9l7 7 7-7"/>', 14, 2);
  const MIC = stroke(
    '<path d="M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21"/>',
    20,
    1.8,
  );
  const STOP =
    '<svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><rect width="14" height="14" rx="3" fill="currentColor"/></svg>';
  const ICONS = {
    mail: stroke('<path d="M4 6h16v12H4zM4 7l8 6 8-6"/>', 16, 1.8),
    calendar: stroke('<path d="M5 6h14v14H5zM5 10h14M9 3v4M15 3v4"/>', 16, 1.8),
  };
  const colour = name => BrokFaces.COLORS[name] || '#f2f2f2';
  const face = (bot, lid = '') =>
    `<div class="kf" data-fk="wk-${esc(bot.id)}" data-own="${esc(bot.id + bot.color + bot.shape)}"${lid ? ` data-lid="${lid}"` : ''} aria-hidden="true">${BrokFaces.svgFor(bot)}</div>`;
  const BROK = { id: 'brok', name: 'Brok', shape: 'teardrop', color: 'magenta' };
  const both = names =>
    names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;

  let topics = [];
  let host = null;
  let poll = 0;
  let recorder = null;
  let phases = [];

  const empty = () => ({
    text: '',
    picked: [],
    off: [],
    list: null,
    asked: '',
    on: {},
    open: '',
    added: [],
    note: '',
    busy: false,
  });
  const week = () => host.state.week;
  const change = next => {
    Object.assign(week(), next);
    host.draw();
  };

  async function begin(owner) {
    host = owner;
    phases = [];
    if (!topics.length)
      topics = (await api('helpers-topics')).topics.map(t => ({ ...t, words: new RegExp(t.words, 'i') }));
  }
  function end() {
    clearTimeout(poll);
    recorder?.cancel();
    recorder = null;
  }

  function cut(text) {
    const hits = [];
    for (const topic of topics) {
      const found = topic.words.exec(text);
      if (!found?.[0]) continue;
      const from = found.index;
      const to = from + found[0].length;
      if (!hits.some(hit => from < hit.to && to > hit.from)) hits.push({ topic, from, to });
    }
    return hits.sort((a, b) => a.from - b.from);
  }
  const heard = () => cut(week().text).map(hit => hit.topic.id);
  function chosen() {
    const here = new Set([...heard(), ...week().picked]);
    return topics.filter(topic => here.has(topic.id) && !week().off.includes(topic.id));
  }
  function marked(text, hits) {
    let at = 0;
    let html = '';
    for (const { topic, from, to } of hits) {
      const off = week().off.includes(topic.id);
      html += esc(text.slice(at, from));
      html += `<span class="mark" data-k="${topic.id}" style="--c:${off ? '#6b6b6e' : colour(topic.color)}">${esc(text.slice(from, to))}</span>`;
      at = to;
    }
    return html + esc(text.slice(at));
  }

  const canThink = () => host.ready('brain');
  function weekFoot(bots) {
    const { note, text } = week();
    if (note)
      return [note, bots.length || (canThink() && text.trim().length > 8) ? 'Try again' : 'Start with Brok'];
    if (bots.length > 3)
      return [
        `${NUMBERS[bots.length] || bots.length} Bots could help. I will suggest the three that fit best.`,
        'Meet them',
      ];
    if (bots.length)
      return [
        `${NUMBERS[bots.length]} ${bots.length === 1 ? 'Bot' : 'Bots'} could take some of this.`,
        bots.length === 1 ? 'Meet it' : 'Meet them',
      ];
    if (text.trim().length > 8 && canThink()) return ['Let me see who could help with that.', 'Find someone'];
    if (text.trim()) return ['I am not sure yet. What did you do too often last week?', 'Start with Brok'];
    return ['Or start with just me. You can add Bots any time.', 'Start with Brok'];
  }
  function weekHtml() {
    const { text } = week();
    const bots = chosen();
    const on = new Set(bots.map(bot => bot.id));
    const [note, button] = weekFoot(bots);
    const words = topics
      .filter(topic => topic.topic)
      .map(
        topic =>
          `<button data-k="${topic.id}" style="--c:${colour(topic.color)}" aria-pressed="${on.has(topic.id)}" data-w="topic" data-v="${topic.id}">${esc(topic.topic)}</button>`,
      )
      .join('');
    const standing = [BROK, ...topics]
      .map(
        (bot, i) =>
          `<div class="stand${i ? '' : ' lead1'}${!i || on.has(bot.id) ? ' on' : ''}" data-k="${bot.id}"><span data-in="${i ? '' : 'hop'}">${face(bot)}</span></div>`,
      )
      .join('');
    const mic = host.ready('voice')
      ? `<button class="micb${recorder ? ' live' : ''}" data-w="speak" aria-label="${recorder ? 'Stop listening' : 'Say it out loud'}">${recorder ? STOP : MIC}</button>`
      : '';
    return `<main class="scr week" data-k="week">${host.title('h1', ['What fills <em>your week?</em>'])}
      <p class="wklead" data-in="fade">Hello, I am Brok. Tell me the way you would tell a friend, and I will find Bots that can take some of it.</p>
      <div class="said" data-in="row"><div class="ghost1${text ? '' : ' none'}" aria-hidden="true">${text ? marked(text, cut(text)) : PLACEHOLDER}\u200b</div><textarea id="wkText" data-k="wkText" aria-label="What fills your week" spellcheck="false" maxlength="${LONGEST}">${esc(text)}</textarea>${mic}</div>
      <div class="topics" role="group" aria-label="Or pick what sounds like you" data-in="row">${words}</div>
      <div class="floor"><div class="${bots.length > 4 ? 'many' : 'few'}">${standing}</div></div>
      <div class="wkfoot"><p role="status">${esc(note)}</p><button class="b pri big" data-w="find">${button} ${ARROW}</button></div></main>`;
  }

  const keyOf = () => JSON.stringify([week().text.trim(), chosen().map(bot => bot.id)]);
  async function find() {
    const { text, off } = week();
    const picked = chosen().map(bot => bot.id);
    const think = canThink() && text.trim().length > 8;
    recorder?.cancel();
    if (!picked.length && !think) return host.to(await leave([]));
    if (week().asked === keyOf() && week().list?.length) return host.to('helpers');
    const asked = keyOf();
    const before = week().list || [];
    change({ busy: true, note: '', list: [], asked: '' });
    host.to('helpers');
    let answer;
    try {
      answer = await api('helpers-suggest', { text, picked, off, think });
    } catch (error) {
      answer = { bots: [], ask: error.message };
    }
    if (!host.alive('helpers')) return change({ busy: false, list: before });
    if (!answer.bots.length) {
      change({ busy: false, list: null, note: answer.ask || NOBODY });
      return host.to('week');
    }
    const on = Object.fromEntries(answer.bots.map(bot => [bot.id, true]));
    change({
      busy: false,
      asked,
      list: answer.bots,
      on,
      open: answer.bots[0].id,
      offered: offeredWith(answer.bots),
    });
    host.enter();
    host.focus();
  }
  const offeredWith = bots => [...new Set([...(week().offered || []), ...bots.map(bot => bot.id)])];

  function sentence(list) {
    const { text, on } = week();
    let at = 0;
    let html = '';
    const said = text.trim();
    const places = list
      .map(bot => ({ bot, from: bot.because ? said.indexOf(bot.because) : -1 }))
      .filter(place => place.from >= 0)
      .sort((a, b) => a.from - b.from);
    for (const { bot, from } of places) {
      if (from < at) continue;
      const to = from + bot.because.length;
      html += `${esc(said.slice(at, from))}<span class="mark${on[bot.id] ? '' : ' pale'}" style="--c:${colour(bot.color)}">${esc(said.slice(from, to))}</span>`;
      at = to;
    }
    return html ? html + esc(said.slice(at)) : '';
  }
  const needs = bot =>
    bot.apps.length
      ? bot.apps
          .map(
            app =>
              `<span class="need1">${ICONS[app.icon] || window.BrokApps?.logo?.(app.icon, 16) || ''}${esc(app.name)}</span>`,
          )
          .join('')
      : '<span class="need1">Nothing</span>';
  function helperRow(bot) {
    const { on, open } = week();
    const shown = open === bot.id;
    return `<div class="helper${on[bot.id] ? '' : ' out'}" data-k="${esc(bot.id)}" data-in="row"><div class="hrow1"><button class="whois" aria-expanded="${shown}" data-w="unfold" data-v="${esc(bot.id)}">${face(bot)}<span><b>${esc(bot.name)}${CHEVRON}</b><span>${esc(bot.purpose)}</span></span><span class="job"><small>First job</small>${esc(bot.first)}</span></button><button class="flip" role="switch" aria-checked="${!!on[bot.id]}" aria-label="Add ${esc(bot.name)}" data-w="flip" data-v="${esc(bot.id)}"><i></i></button></div>
      <div class="more1${shown ? ' on' : ''}"><div${shown ? '' : ' inert'}><div class="about1"><p>${esc(bot.what)}</p><div><small>Needs</small>${needs(bot)}<small class="kind">${bot.made ? 'Made for you' : 'Ready made'}</small></div></div></div></div></div>`;
  }
  function helpersHtml() {
    const { list, busy, on } = week();
    if (busy) {
      const crowd = chosen().slice(0, 6);
      return `<main class="scr week seeking" data-k="looking">${host.title('h2', ['Let me think who <em>could do that.</em>'])}<div class="crowd">${(crowd.length ? crowd : [BROK]).map((bot, i) => `<span class="bob" style="animation-delay:-${i * 170}ms">${face(bot)}</span>`).join('')}</div><p role="status">This takes a few seconds.</p></main>`;
    }
    const kept = list.filter(bot => on[bot.id]);
    const add = !kept.length
      ? 'Start with Brok'
      : kept.length === list.length && list.length > 1
        ? `Add ${list.length === 2 ? 'both' : 'all three'}`
        : `Add ${both(kept.map(bot => bot.name))}`;
    const heading =
      list.length === 1 ? `${esc(list[0].name)} could` : `These ${NUMBERS[list.length].toLowerCase()} could`;
    const said = sentence(list);
    return `<main class="scr week" data-k="helpers">${host.title('h2', [`${heading} <em>take that on.</em>`])}${said ? `<p class="quote1" data-in="fade">${said}</p>` : ''}
      <div class="helpers">${list.map(helperRow).join('')}</div>
      <div class="wkfoot start"><button class="b pri big" data-w="hire"${week().adding ? ' disabled' : ''}>${esc(add)} ${ARROW}</button><button class="b txt" data-w="to" data-v="week">Change what I said</button><p>They work when you ask, or at times you agree. You can change names and faces.</p></div></main>`;
  }
  async function leave(ids) {
    const { offered = [] } = week();
    change({ adding: true });
    try {
      const { added } = await api('helpers-keep', { ids, offered });
      change({ added: added.map(bot => bot.id) });
      await refresh();
    } catch (error) {
      toast(error.message);
      return host.state.scr;
    } finally {
      change({ adding: false });
    }
    return 'setup';
  }

  const PHASES = {
    mail: ['Waiting for your email', 0.24],
    waits: ['Getting ready', 0.24],
    asks: ['Has a question for you in the chat', 1],
    done: ['Done, it is in the chat', 1],
    stopped: ['Stopped before it was done', 0.24],
  };
  const botsAtWork = () => {
    const { list, added } = week();
    return (list || []).filter(bot => added.includes(bot.id));
  };
  const showsStart = () => host.ready('brain') && botsAtWork().length > 0;
  function startHtml() {
    const bots = botsAtWork();
    const phaseOf = bot => phases.find(phase => phase.id === bot.id) || { phase: 'waits', step: '' };
    const nameOf = bot => phaseOf(bot).name || bot.name;
    const asleep = bots.filter(bot => phaseOf(bot).phase === 'mail');
    const busy = bots.some(bot => ['works', 'waits'].includes(phaseOf(bot).phase));
    const begun = bots.filter(bot => !asleep.includes(bot));
    const names = both(asleep.map(nameOf));
    const heading = asleep.length
      ? ['One sign in, <em>and it starts.</em>', 'One sign in, <em>and everyone starts.</em>'][
          bots.length > 1 ? 1 : 0
        ]
      : `${bots.length > 1 ? 'Everyone' : esc(nameOf(bots[0]))} ${busy ? 'is <em>at work.</em>' : 'has <em>an answer.</em>'}`;
    const lead = asleep.length
      ? `${names} ${asleep.length === 1 ? 'reads' : asleep.length === 2 ? 'both read' : 'all read'} your email, so connect it once.${begun.length ? ` ${both(begun.map(nameOf))} ${begun.length === 1 ? 'needs' : 'need'} nothing and can start right away.` : ''}`
      : 'You can close this. What they find waits in their chats.';
    const columns = bots
      .map(bot => {
        const { phase, step } = phaseOf(bot);
        const [words, lid] = PHASES[phase] || [step || 'Getting started', 1];
        return `<li data-phase="${phase}" data-k="${esc(bot.id)}"><div class="stage1">${face({ ...bot, name: nameOf(bot) }, lid < 1 ? lid : '')}</div><h2>${esc(nameOf(bot))}</h2><p>${esc(bot.first)}</p><div class="thread1" aria-hidden="true"><i style="--c:${colour(bot.color)}"></i></div><small role="status">${esc(words)}</small></li>`;
      })
      .join('');
    const buttons = asleep.length
      ? `<button class="b pri big" data-w="mail">Connect your email</button><button class="b txt" data-w="done">Later</button><p>They read new mail and write drafts. Only you can send.</p>`
      : `<button class="b pri big" data-w="done">Open Brok ${ARROW}</button><p>Your Bots are on the left. Click one to talk to it.</p>`;
    return `<main class="scr week" data-k="start">${host.title('h2', [heading])}<p class="wklead" data-in="fade">${esc(lead)}</p><ul class="atwork" style="--n:${bots.length}" data-in="row">${columns}</ul><div class="wkfoot start">${buttons}</div></main>`;
  }
  async function watch() {
    clearTimeout(poll);
    if (!host.alive('first') || !showsStart()) return;
    const ids = botsAtWork().map(bot => bot.id);
    const answer = await api('helpers-start', { ids }).catch(() => null);
    if (!host.alive('first')) return;
    if (answer) {
      phases = answer.bots;
      host.draw();
    }
    poll = setTimeout(watch, POLL_MS);
  }

  async function speak() {
    if (recorder) return recorder.stop();
    const before = week().text.trim();
    const write = said => {
      const text = [before, said].filter(Boolean).join(' ').slice(0, LONGEST);
      const box = $('wkText');
      if (box) box.value = text;
      change({ text, note: '' });
    };
    try {
      recorder = await BrokVoice.listen({ onText: ({ text }) => host.alive('week') && write(text) });
      if (!host.alive('week')) {
        recorder.cancel();
        return;
      }
      host.draw();
      const said = await recorder.done;
      if (said && host.alive('week')) write(said);
    } catch (error) {
      toast(error.message);
    } finally {
      recorder = null;
      if (host.alive('week')) host.draw();
    }
  }
  function topic(id) {
    const { picked, off } = week();
    const on = chosen().some(bot => bot.id === id);
    const without = list => list.filter(other => other !== id);
    change({
      note: '',
      picked: on ? without(picked) : [...picked, id],
      off: on ? [...off, id] : without(off),
    });
  }
  const PRESSES = {
    topic,
    speak,
    find,
    unfold: id => change({ open: week().open === id ? '' : id }),
    flip: id => change({ on: { ...week().on, [id]: !week().on[id] } }),
    hire: async () => {
      if (week().adding) return;
      host.to(
        await leave(
          week()
            .list.filter(bot => week().on[bot.id])
            .map(bot => bot.id),
        ),
      );
    },
    mail: () => host.connectMail(),
  };
  function typed(event) {
    if (event.target.id !== 'wkText') return;
    const text = event.target.value;
    const still = cut(text).map(hit => hit.topic.id);
    change({ text, note: '', off: week().off.filter(id => still.includes(id)) });
  }
  function key(event) {
    if (event.target.id !== 'wkText' || event.key !== 'Enter' || event.shiftKey || event.isComposing)
      return false;
    event.preventDefault();
    find();
    return true;
  }
  const save = () => {
    const { text, picked, off, list, asked, on, open, added, offered } = week();
    return { text, picked, off, list, asked, on, open, added, offered };
  };

  return {
    begin,
    end,
    empty,
    save,
    watch,
    typed,
    key,
    showsStart,
    PRESSES,
    html: { week: weekHtml, helpers: helpersHtml, start: startHtml },
    parts: { face, needs, colour, paint, ARROW },
  };
})();
