window.BrokX = (() => {
  const { esc } = Kit;
  const ui = {};
  const clocks = new Map();
  const seen = new Set();
  const HOUR = 3_600_000;
  const CROSS =
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18"/></svg>';
  const PLUS =
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  const PLAY =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5.2v13.6a.8.8 0 0 0 1.2.7l10.6-6.8a.8.8 0 0 0 0-1.4L9.2 4.5a.8.8 0 0 0-1.2.7z"/></svg>';
  const TINTS = ['#2a6df4', '#8b4df0', '#c2377e', '#b4531f', '#1b8a5a', '#17808f'];
  const uiState = id => (ui[id] ??= { at: 1 });
  const button = (action, words, className = 'btn', more = '') =>
    `<button type="button" class="${className}" data-xp="${action}"${more}>${words}</button>`;
  const textButton = (action, words, more) => button(action, words, 'xlk', more);
  const fileUrlOf = p => `/brok/app/file?path=${encodeURIComponent(p)}`;
  const pictureUrl = clip => `/brok/app/look?path=${encodeURIComponent(clip.path)}&v=${clip.at}`;
  const isMovie = p => /\.(mp4|mov)$/i.test(p);
  const shortNumber = n =>
    n >= 1e6
      ? `${(n / 1e6).toFixed(n < 1e7 ? 1 : 0).replace('.0', '')}M`
      : n >= 1e3
        ? `${(n / 1e3).toFixed(n < 1e4 ? 1 : 0).replace('.0', '')}K`
        : String(n);
  const age = t => {
    const m = Math.max(1, Math.round((Date.now() - t) / 60000));
    return m < 60
      ? `${m} min`
      : m < 1440
        ? `${Math.round(m / 60)} ${Math.round(m / 60) === 1 ? 'hour' : 'hours'}`
        : `${Math.round(m / 1440)} ${Math.round(m / 1440) === 1 ? 'day' : 'days'}`;
  };
  const clock = t => new Date(t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const dayName = (t, now = new Date()) => {
    const d = new Date(t);
    const n = Math.round((new Date(d).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 864e5);
    return n === 0
      ? ''
      : n === 1
        ? 'tomorrow'
        : d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
  };
  const timePhrase = t => `${dayName(t) ? dayName(t) + ' ' : ''}at ${clock(t)}`;
  const graphemes = new Intl.Segmenter('en', { granularity: 'grapheme' });
  function postLength(text) {
    let n = 0;
    const rest = String(text || '')
      .normalize('NFC')
      .replace(/\bhttps?:\/\/[^\s]+/gi, () => {
        n += 23;
        return '';
      });
    for (const { segment: g } of graphemes.segment(rest))
      n += /\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(g)
        ? 2
        : [...g].reduce((s, c) => {
            const p = c.codePointAt(0);
            return (
              s +
              (p <= 4351 || (p >= 8192 && p <= 8205) || (p >= 8208 && p <= 8223) || (p >= 8242 && p <= 8247)
                ? 1
                : 2)
            );
          }, 0);
    return n;
  }
  const lengthLimit = bot => (bot?.xLong ? 25000 : 280);
  const lengthNote = (t, bot) => {
    const n = lengthLimit(bot) - postLength(t);
    return n < 0 ? `${-n} too many` : n <= 60 ? `${n} left` : '';
  };
  const nameOf = item => (item.posts.length > 1 ? 'thread' : item.to ? 'reply' : 'post');

  const avatar = (n, c) =>
    `<span class="xav" style="background:${c}" aria-hidden="true">${esc([...n.replace(/^@/, '')][0]?.toUpperCase() || '?')}</span>`;
  const ownAvatar = () => avatar(S.name || 'You', '#3a3a3f');
  const ownName = bot =>
    `<div class="xwh"><b>You</b>${bot?.xMe ? `<span>@${esc(bot.xMe)}</span>` : ''}</div>`;
  const answeredPost = t =>
    `<div class="xpo cn" data-k="to">${avatar(t.name, TINTS[[...t.handle].reduce((s, c) => s + c.charCodeAt(0), 0) % TINTS.length])}<div><div class="xwh"><b>${esc(t.name)}</b><span>@${esc(t.handle)}${t.at ? ` · ${age(t.at)}` : ''}</span></div><div class="xtx">${esc(t.text)}</div>${t.views || t.replies ? `<div class="xnm">${t.replies ? `<span>${shortNumber(t.replies)} ${t.replies === 1 ? 'reply' : 'replies'}</span>` : ''}${t.views ? `<span>${shortNumber(t.views)} views</span>` : ''}</div>` : ''}</div></div>`;
  function clipHtml(item, post, edit, small) {
    const clip = item.clips.find(o => o.path === post.clip);
    if (!clip) return '';
    const playing = edit && uiState(item.id).play === post.clip;
    return `<div class="xcl${small ? ' sm' : ''}" data-k="c-${esc(clip.path)}">${playing ? `<video src="${fileUrlOf(clip.path)}" controls autoplay playsinline></video>` : `<img src="${pictureUrl(clip)}" alt="${esc(clip.name)}">${isMovie(clip.path) && edit ? button('play', PLAY, 'xpl', ` data-v="${esc(clip.path)}" aria-label="Play the clip"`) : ''}`}${edit ? button('noclip', CROSS, 'xx', ` data-p="${post.id}" aria-label="Remove the clip"`) : ''}</div>`;
  }
  function clipChoices(item, post) {
    if (uiState(item.id).pick !== post.id) return '';
    return `<div class="xst" data-k="s-${post.id}" role="group" aria-label="Clips to choose from">${item.clips.map((clip, n) => `<button type="button" class="${clip.path === post.clip ? 'on' : ''}" style="--i:${n}" data-k="${esc(clip.path)}" data-xp="clip" data-p="${post.id}" data-v="${esc(clip.path)}" aria-pressed="${clip.path === post.clip}" aria-label="${esc(clip.name)}" title="${esc(clip.name)}"><img src="${pictureUrl(clip)}" alt=""></button>`).join('')}<button type="button" class="add" data-k="file" style="--i:${item.clips.length}" data-xp="file" data-p="${post.id}" aria-label="Choose a file from this computer" title="From this computer">${PLUS}</button></div>`;
  }
  function postEditor(item, post, n, bot) {
    const many = item.posts.length > 1;
    const last = n === item.posts.length - 1;
    const open = uiState(item.id).pick === post.id;
    return `<div class="xpo${last ? '' : ' cn'}" data-k="p-${post.id}">${ownAvatar()}<div>${n ? '' : ownName(bot)}<div class="xed" data-k="e${item.rev || 0}"><label class="sr-only" for="x-${post.id}">${many ? `Post ${n + 1} of ${item.posts.length}` : `Your ${nameOf(item)}`}</label><textarea id="x-${post.id}" data-xf="${post.id}" rows="1" placeholder="What do you want to say?">${esc(post.text)}</textarea></div>${clipHtml(item, post, true)}${clipChoices(item, post)}
      <div class="xbr">${textButton('pick', open ? 'Hide clips' : post.clip ? 'Try another clip' : 'Add a picture or clip', ` data-p="${post.id}" aria-expanded="${open}"`)}${many ? textButton('less', 'Remove this post', ` data-p="${post.id}"`) : ''}${last && !item.to ? textButton('more', 'Add a post') : ''}<span class="xct${postLength(post.text) > lengthLimit(bot) ? ' bad' : ''}" role="status">${lengthNote(post.text, bot)}</span></div></div></div>`;
  }

  const timesToOffer = best => {
    const n = new Date();
    const at = (days, hour) => new Date(n.getFullYear(), n.getMonth(), n.getDate() + days, hour).getTime();
    const evening = best ?? 19;
    return [
      ['20', 'In 20 minutes', 0],
      ...(at(0, evening) > Date.now() + 25 * 60000
        ? [['eve', `${evening >= 17 ? 'Tonight' : 'Today'}, ${evening}:00`, at(0, evening)]]
        : []),
      ['tom', `Tomorrow, ${best ?? 9}:00`, at(1, best ?? 9)],
      ['own', 'Pick a time', 0],
    ];
  };
  function timeChoices(item, card) {
    const state = uiState(item.id);
    if (!state.later) return '';
    const choices = timesToOffer(card.best);
    const t = choices.find(o => o[0] === state.t);
    const own = state.t === 'own';
    const local = new Date(Date.now() - new Date().getTimezoneOffset() * 60000 + 36e5)
      .toISOString()
      .slice(0, 16);
    return `<div class="xwn" data-k="when"><div class="xtm" role="group" aria-label="When to post">${choices.map(([k, w]) => `<button type="button" class="${state.t === k ? 'on' : ''}" data-xp="time" data-v="${k}" aria-pressed="${state.t === k}">${w}</button>`).join('')}</div>${own ? `<label class="xow"><span class="sr-only">Day and time</span><input type="datetime-local" data-xo value="${esc(state.own || local)}" min="${local.slice(0, 11)}00:00"></label>` : ''}${card.best != null && t && ['eve', 'tom'].includes(state.t) ? '<p class="mcs">Your last posts did best around this time.</p>' : ''}</div>`;
  }
  const plannedTime = (item, card) => {
    const state = uiState(item.id);
    if (!state.later || !state.t) return 0;
    if (state.t === '20') return Date.now() + 20 * 60000;
    if (state.t === 'own') return state.own ? new Date(state.own).getTime() : Date.now() + HOUR;
    return timesToOffer(card.best).find(t => t[0] === state.t)?.[2] || 0;
  };
  const noteHtml = (title, p, acts) =>
    `<div class="xnt" data-k="note-${esc(title.slice(0, 18))}"><h4 role="status">${title}</h4><p>${p}</p>${acts ? `<div class="acts">${acts}</div>` : ''}</div>`;
  function openFooter(item, card, bot, isList) {
    const state = uiState(item.id);
    const fault = item.fault;
    const name = esc(bot?.name || 'the Bot');
    const excess = item.posts.reduce(
      (s, post) => s + Math.max(0, postLength(post.text) - lengthLimit(bot)),
      0,
    );
    if (!bot?.xOn)
      return noteHtml(
        `Turn on posting for ${name}?`,
        `With this on, Brok can post what you approve from ${name}’s browser, one press at a time. Nothing else goes out.`,
        button('on', 'Turn on', 'btn pri') +
          (isList ? button('skip', 'Skip') : state.no ? '' : button('no', 'Not now')),
      );
    if (excess)
      return noteHtml(
        `${excess} ${excess === 1 ? 'character' : 'characters'} too many`,
        'X allows 280 without Premium. Brok can shorten it and keep the joke.',
        button('short', state.busy ? 'Shortening' : 'Shorten it', 'btn', state.busy ? ' disabled' : '') +
          textButton('long', 'I have Premium'),
      );
    if (fault && !state.again) {
      if (fault.why === 'gone' || fault.why === 'closed')
        return noteHtml(
          `Your ${nameOf(item)} did not go out`,
          `${esc(fault.text)} Your words are kept.`,
          button('alone', 'Post it on its own') + textButton('copy', 'Copy') + textButton('skip', 'Skip'),
        );
      if (fault.why === 'out')
        return noteHtml(
          'You are signed out of X',
          `Sign in once on ${name}’s computer. Your ${nameOf(item)} waits here.`,
          button('box', 'Open its computer', 'btn pri') + textButton('again', 'I am signed in'),
        );
      if (fault.why === 'check')
        return noteHtml(
          'X wants to know it is you',
          `${fault.text && fault.text !== 'X wants to know it is you.' ? `X said: ${esc(fault.text)} ` : ''}Brok stopped and will not try again by itself.`,
          button('box', 'Open its computer', 'btn pri') + textButton('again', 'It is sorted'),
        );
      if (fault.why === 'who')
        return noteHtml(
          'X is on another account',
          `${esc(fault.text)} Check which one you want.`,
          button('box', 'Open its computer') + textButton('again', `Use @${esc(bot.xMe)}`),
        );
    }
    if (item.to?.at && Date.now() - item.to.at > 6 * HOUR && !item.anyway)
      return noteHtml(
        `This post is ${age(item.to.at)} old`,
        'A reply now reaches fewer people.',
        button('anyway', 'Post anyway') + textButton('skip', 'Skip'),
      );
    const t = plannedTime(item, card);
    const n = nameOf(item);
    return `${fault && !state.again ? `<p class="mcbad" role="alert">${esc(fault.text)}</p>` : ''}${timeChoices(item, card)}<div class="acts" data-k="acts">${button('send', state.later && state.t ? `Post ${timePhrase(t)}` : `Post ${n}`, 'btn pri')}${isList && !state.later ? button('skip', 'Skip') : button('late', state.later ? 'Cancel' : 'Post later')}${item.to ? textButton('show', 'Show the post') : ''}${textButton('ask', `Ask ${name} to change it`)}</div>${isList ? '' : `<p class="mcs">${bot.xMe ? `Goes out from @${esc(bot.xMe)}. ` : ''}Nothing is posted until you press Post.</p>`}`;
  }
  const postedWords = (item, bot) =>
    item.posts
      .map(
        (post, n) =>
          `<div class="xpo fly${n < item.posts.length - 1 ? ' cn' : ''}" data-k="r-${post.id}" style="--i:${n}">${ownAvatar()}<div>${n ? '' : ownName(bot)}<div class="xtx">${esc(post.text)}</div>${clipHtml(item, post, false, true)}</div></div>`,
      )
      .join('');
  function closedFooter(item, bot) {
    const n = nameOf(item);
    const name = esc(bot?.name || 'the Bot');
    const stats = item.stats;
    const fault = item.fault;
    if (item.status === 'wait') {
      if (!clocks.has(item.at))
        clocks.set(item.at, Math.max(0, item.waitMs - Math.max(0, item.at - Date.now())));
      return `<div class="xnt" data-k="wait"><h4 role="status">Posting your ${n}</h4><p>You have ten seconds to change your mind.</p><div class="mcu"><i style="animation-duration:${item.waitMs}ms;animation-delay:-${clocks.get(item.at)}ms"></i></div><div class="acts">${button('undo', 'Undo')}</div></div>`;
    }
    if (item.status === 'later')
      return noteHtml(
        `Goes out ${timePhrase(item.at)}`,
        `${item.planned ? '' : 'Brok leaves a few minutes between posts. '}${item.to ? 'Brok checks first that the post is still up. ' : ''}Brok has to be running.`,
        button('undo', 'Change it'),
      );
    if (item.status === 'posting')
      return `<div class="xnt" data-k="going"><h4 role="status"><span class="shim">${item.sending ? 'Posting' : 'Writing it on X'}</span></h4><p>${name}’s browser is doing this now.</p></div>`;
    if (item.status === 'skipped') return noteHtml('Skipped', `${name} keeps this in mind.`, '');
    if (item.status === 'unsure')
      return noteHtml(
        'Not sure it went out',
        `${esc(fault?.text || '')} Have a look first, so it is not posted twice.`,
        button('mine', 'Check on X') + textButton('undo', 'Post again'),
      );
    if (fault?.why === 'part')
      return noteHtml(
        'Your thread stopped halfway',
        esc(fault.text),
        button('see', 'Open on X') + textButton('copy', 'Copy the words'),
      );
    const numbers =
      stats && !stats.none
        ? [
            stats.views != null ? `${shortNumber(stats.views)} ${stats.views === 1 ? 'view' : 'views'}` : '',
            `${shortNumber(stats.likes || 0)} ${stats.likes === 1 ? 'like' : 'likes'}`,
          ]
            .filter(Boolean)
            .join(' and ')
        : '';
    return noteHtml(
      `${Kit.ICONS.tick(16)}${stats?.gone ? `Your ${n} is no longer on X` : stats?.well ? `Your ${n} did well` : 'Posted'}`,
      stats?.gone
        ? 'It was deleted, or X took it down.'
        : numbers
          ? `${numbers} after an hour. ${name} keeps this in mind for the next one.`
          : stats?.none
            ? `At ${clock(item.postedAt)}.`
            : `${name} looks again in an hour and tells you how it did.`,
      stats?.gone ? '' : button('see', 'Open on X'),
    );
  }
  const itemHtml = (item, card, bot, isList) =>
    `${item.to && !isList ? answeredPost(item.to) : ''}${item.status === 'edit' ? item.posts.map((post, n) => postEditor(item, post, n, bot)).join('') : postedWords(item, bot)}<div class="xin" data-k="foot">${item.status === 'edit' ? openFooter(item, card, bot, isList) : closedFooter(item, bot)}</div>`;
  const statusLabel = item =>
    ({
      wait: 'Posting now',
      posting: 'Posting now',
      later: dayName(item.at)
        ? `${dayName(item.at)[0].toUpperCase()}${dayName(item.at).slice(1)}, ${clock(item.at)}`
        : `At ${clock(item.at)}`,
      posted: item.stats?.views ? `${shortNumber(item.stats.views)} views` : 'Posted',
      skipped: 'Skipped',
      unsure: 'Have a look',
    })[item.status] || (item.fault ? 'Not posted' : '');
  const NUMBER_WORDS = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'];
  const isOldPost = item => item.to?.at && Date.now() - item.to.at > 6 * HOUR && !item.anyway;
  function listHtml(card, bot, id) {
    const state = uiState(id);
    if (state.open === undefined) state.open = card.items.find(item => item.status === 'edit')?.id || '';
    const open = card.items.filter(item => item.status === 'edit');
    const ready = open.filter(item => !isOldPost(item));
    const done = card.items.length - open.length;
    const wait = card.items.filter(item => ['wait', 'later', 'posting'].includes(item.status)).length;
    return `<div class="xrs">${card.items
      .map((item, n) => {
        const isOpen = state.open === item.id;
        const clip = item.clips.find(o => o.path === item.posts[0].clip);
        const subtitle = item.to
          ? [
              item.to.text.split('\n')[0] || `@${item.to.handle}`,
              item.to.views
                ? `${shortNumber(item.to.views)} views${item.to.at ? ` in ${age(item.to.at)}` : ''}`
                : item.to.at
                  ? age(item.to.at)
                  : '',
            ]
              .filter(Boolean)
              .join(' · ')
          : item.posts.length > 1
            ? `Thread, ${item.posts.length} posts`
            : 'New post';
        return `<div class="xit" data-k="${item.id}" style="--n:${n}"><button type="button" class="xrw" data-xp="open" data-i="${item.id}" aria-expanded="${isOpen}">${clip ? `<img src="${pictureUrl(clip)}" alt="">` : `<span class="xno">${item.to ? avatar(item.to.name, TINTS[n % TINTS.length]) : ownAvatar()}</span>`}<span class="xrt"><b>${esc(item.posts[0].text || clip?.name || '')}</b><small>${esc(subtitle)}</small></span><span class="xrl">${statusLabel(item) || (isOpen ? '' : 'Open')}</span></button><div class="xfo${isOpen ? ' open' : ''}"><div${isOpen ? '' : ' inert'}>${isOpen || state.was === item.id ? `<div class="xbd" data-i="${item.id}">${itemHtml(item, card, bot, true)}</div>` : ''}</div></div></div>`;
      })
      .join(
        '',
      )}</div><div class="acts" data-k="all">${ready.length > 1 && bot?.xOn ? button('all', `Post ${done ? `the other ${(NUMBER_WORDS[ready.length] || ready.length).toLowerCase()}` : `all ${(NUMBER_WORDS[ready.length] || ready.length).toLowerCase()}`}`, 'btn pri') + `<span class="mcs in">Spread over the next ${ready.length > 3 ? `${Math.round(((ready.length - 1) * 11) / 5) * 5} minutes` : ready.length === 3 ? 'half hour' : 'quarter of an hour'}</span>` : !open.length && wait ? `<p class="mcs in" role="status">${wait} on ${wait === 1 ? 'its' : 'their'} way. Open one to stop it.</p>` : ''}</div>`;
  }
  function rowHtml(row) {
    const card = row.b.message.x;
    const bot = byId(cur);
    const isList = card.items.length > 1;
    const item = card.items[0];
    const fresh = Date.now() - (row.b.timestampMs || 0) < 5000 && !seen.has(row.id);
    if (fresh) setTimeout(() => seen.add(row.id), 1200);
    const title =
      card.title ||
      (isList
        ? `${NUMBER_WORDS[card.items.length] || card.items.length} suggestions for X`
        : item.posts.length > 1
          ? `Your thread, ${(NUMBER_WORDS[item.posts.length] || String(item.posts.length)).toLowerCase()} posts long. Change anything you like.`
          : `Here is a ${nameOf(item)} for X.`);
    return `<div class="row mcard xcard${fresh ? ' new' : ''}" data-morph="s" data-row="${esc(row.id)}">${face(bot, 's32')}<div class="mcb"><p class="xhd">${esc(title)}</p>${isList ? `<p class="mch dim">Open one to read or change it.</p>${listHtml(card, bot, row.id)}` : `<div data-i="${item.id}" data-k="one">${itemHtml(item, card, bot, false)}</div>`}</div></div>`;
  }

  return { rowHtml, postLength, lengthLimit, lengthNote, nameOf, uiState, plannedTime };
})();
