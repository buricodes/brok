(() => {
  const START =
    /^(The Bot hit an error: |Claude Code exited: |No agent found\.|Out of Claude usage on this account: )/;
  const esc = s =>
    String(s ?? '').replace(
      /[&<>"']/g,
      c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
    );
  const RULES = [
    [
      /^No agent found|Pick a provider, paste a key/,
      n => ({
        title: `${n} isn't set up yet`,
        body: 'Connect Claude Code or add an API key, then try again.',
        go: 'brain',
      }),
    ],
    [
      /^Out of Claude usage/,
      (n, t) => ({
        title: 'Out of Claude usage',
        body: `${t.replace(START, '').replace(/ ?Switch account( or model)? in (Brok setup|Settings) to keep going\.$/, '')} Switch to another account or model to keep going.`.trim(),
        go: 'accounts',
      }),
    ],
    [
      /credit balance|billing|insufficient_quota/i,
      () => ({
        title: 'Your API credit has run out',
        body: 'Add credit with your API provider, then try again.',
        go: 'brain',
      }),
    ],
    [
      /authentication|invalid x-api-key|invalid.api.key|\b(401|403):/i,
      () => ({
        title: "Your API key wasn't accepted",
        body: 'It may be wrong, expired or switched off. Check the key in Settings.',
        go: 'brain',
      }),
    ],
    [
      /prompt is too long|context.{0,20}(length|window|limit)|too many tokens|\b413:/i,
      n => ({
        title: 'This chat has got too long',
        body: `Start a new conversation. ${n} keeps its memories and skills, but this chat is cleared.`,
        go: 'fresh',
        retry: false,
      }),
    ],
    [
      /model declined|refus/i,
      () => ({
        title: 'The model declined this one',
        body: 'Try another model, or ask in a different way.',
        go: 'model',
      }),
    ],
    [
      /\b404:.*model|model.*(not_found|not found|does not exist)/i,
      () => ({
        title: "This model isn't available",
        body: 'Choose another one, then try again.',
        go: 'model',
      }),
    ],
    [
      /overloaded|\b(500|502|503|529):/i,
      () => ({ title: 'The model is very busy', body: 'This usually clears within a minute or two.' }),
    ],
    [
      /rate_limit|\b429:/i,
      () => ({ title: 'Too many requests at once', body: 'Wait a minute, then try again.' }),
    ],
    [
      /fetch failed|network|terminated|socket|ENOTFOUND|EAI_AGAIN|ECONN|ETIMEDOUT/i,
      n => ({ title: `${n} couldn't get online`, body: 'Check your internet connection, then try again.' }),
    ],
    [
      /tool_result|tool_use|messages\.\d+|signature/i,
      n => ({
        title: `${n} lost its place in this chat`,
        body: 'Part of the saved conversation got mixed up. Trying again usually sorts it out.',
      }),
    ],
  ];
  const GO = {
    brain: 'Open settings',
    accounts: 'Switch account',
    fresh: 'New conversation',
    model: 'Choose a model',
  };
  const REDO =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 6.3"/><path d="M20 4.5V11h-6.5"/></svg>';
  const CHEV =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>';

  function parts(raw) {
    const text = raw.replace(START, m => (/^(No agent|Out of)/.test(m) ? m : ''));
    const code = text.match(/\b([45]\d\d):/)?.[1] || '';
    let message = text;
    let id = text.match(/"request_id"\s*:\s*"([^"]+)"/)?.[1] || '';
    const at = text.indexOf('{');
    if (at >= 0) {
      try {
        const o = JSON.parse(text.slice(at));
        message = o.error?.message || o.message || text;
      } catch {
        const m = text.match(/"message"\s*:\s*"((?:[^"\\]|\\.)*)/);
        if (m) message = m[1].replace(/\\(.)/g, '$1');
      }
    }
    return { message, code, id };
  }
  const is = text => START.test(text || '');
  function read(text, name) {
    const hit = RULES.find(([re]) => re.test(text));
    return {
      title: `${name} couldn't finish this`,
      body: 'It ran into a problem it did not expect. Trying again often works.',
      ...(hit ? hit[1](name, text) : {}),
    };
  }
  function details(text) {
    const d = parts(text);
    const line = (k, v) => (v ? `<div><dt>${k}</dt><dd>${esc(v)}</dd></div>` : '');
    return `<div class="tb-more"><div class="tb-in"><dl>${line('What it said', d.message)}${line('Code', d.code)}${line('Request', d.id)}</dl><button class="tb-copy" data-trouble="copy" data-raw="${esc(text)}">Copy details</button></div></div>`;
  }
  const toggle =
    '<button class="tb-link" data-trouble="more" aria-expanded="false">Details' + CHEV + '</button>';
  function html(text, { name, face, latest, fresh, canRetry }) {
    const t = read(text, name);
    if (!latest)
      return `<div class="row"><div class="tb old"><div class="tb-line"><span>${esc(t.title)}</span>${toggle}</div>${details(text)}</div></div>`;
    const retry = canRetry && t.retry !== false;
    const main = t.go && t.go !== 'model' ? 'go' : 'retry';
    const go = t.go
      ? `<button class="tb-btn${main === 'go' || !retry ? ' pri' : ''}" data-trouble="go" data-go="${t.go}">${GO[t.go]}</button>`
      : '';
    const again = retry
      ? `<button class="tb-btn${main === 'retry' ? ' pri' : ''}" data-trouble="retry">${REDO}<span>Try again</span></button>`
      : '';
    return `<div class="row"><div class="tb${fresh ? ' in' : ''}" role="status"><div class="tb-face" aria-hidden="true">${face}</div><div class="tb-body"><b>${esc(t.title)}</b><p>${esc(t.body)}</p><div class="tb-acts">${main === 'go' ? go + again : again + go}${toggle}</div>${details(text)}</div></div></div>`;
  }
  const span = ms => {
    const m = Math.max(1, Math.round(ms / 60_000));
    const h = Math.floor(m / 60);
    const d = Math.floor(h / 24);
    const n = (x, one) => `${x} ${one}${x === 1 ? '' : 's'}`;
    return d
      ? `${n(d, 'day')}${h % 24 ? ` and ${n(h % 24, 'hour')}` : ''}`
      : h
        ? `${n(h, 'hour')}${m % 60 ? ` and ${n(m % 60, 'minute')}` : ''}`
        : n(m, 'minute');
  };
  const clock = t => {
    const d = new Date(t);
    const time = d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
    const today = new Date();
    const next = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 1);
    return d.toDateString() === today.toDateString()
      ? time
      : `${time} ${d.toDateString() === next.toDateString() ? 'tomorrow' : 'on ' + d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}`;
  };
  function limitHtml(l, { id, name, face, open, at }) {
    const t = clock(l.resetAt);
    const left = l.resetAt - Date.now();
    const all = Math.max(3600_000, Math.min(5 * 3600_000, l.resetAt - at));
    const o = l.sentAt ? 0 : Math.max(0, Math.min(100, Math.round((left / all) * 100)));
    const b = (how, text, cls = '') =>
      `<button class="btn ${cls}" data-trouble="limit" data-how="${how}" data-row="${esc(id)}">${text}</button>`;
    const key = l.key ? b('key', 'Send now with your key') : '';
    const [title, body, acts] = l.sentAt
      ? [
          l.byKey ? 'Sent with your key' : `Sent again at ${clock(l.sentAt)}`,
          l.byKey
            ? `This one is billed to your key. Your plan is back at ${t}.`
            : 'Your plan was back, so the message went out by itself.',
          '',
        ]
      : l.later
        ? [
            `Goes out by itself at ${t}`,
            'You can close the window. This computer has to be awake, otherwise it goes out when it wakes.',
            b('cancel', 'Do not send it') + key,
          ]
        : [
            `Your plan is used up until ${t}`,
            `${esc(name)} could not finish your last message. The plan is back in ${span(left)}.`,
            open
              ? b('later', `Send it at ${t}`, 'pri') +
                key +
                '<button class="tb-link" data-trouble="go" data-go="accounts">Switch account</button>'
              : '',
          ];
    return `<div class="row" data-morph="l"><div class="lmt${l.sentAt ? ' sent' : ''}"><div class="clk" aria-hidden="true"><svg viewBox="0 0 36 36"><circle class="r1" cx="18" cy="18" r="15.9"/><circle class="r2" cx="18" cy="18" r="15.9" style="--o:${o}"/></svg>${face}</div><div><b role="status">${title}</b><p>${body}</p>${acts ? `<div class="acts">${acts}</div>` : ''}</div></div></div>`;
  }
  function more(btn) {
    const box = btn.closest('.tb');
    const open = box.classList.toggle('open');
    btn.setAttribute('aria-expanded', String(open));
  }
  window.Trouble = { is, read, html, limitHtml, more };
})();
