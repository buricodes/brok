window.BrokMarkup = (() => {
  const { esc, paint } = Kit;
  const TAIL = /\n*\(Picture marks: [\s\S]*\)$/;
  const MOST = 12;
  const SIDE = 2000;
  const KEPT = 8;
  const ICO = d =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const PEN = ICO('<path d="m4 20 1-4L16 5l3 3L8 19z"/>');
  const PIN = ICO('<path d="M12 21s-6-5.5-6-10.5a6 6 0 0 1 12 0C18 15.5 12 21 12 21z"/>');
  const BACK = ICO('<path d="M8 6 4 10l4 4M4 10h10a5 5 0 0 1 0 10h-3"/>');
  const kept = new Map();
  const blank = () => ({ marks: [], all: '' });
  let m = null;
  let line = null;
  const box = () => $('modal').querySelector('.mkp');
  const open1 = () => m && $('modal').classList.contains('show') && box();
  const d = pts => (pts.length === 1 ? `M${pts[0]}l.01 0` : 'M' + pts.map(p => p.join(' ')).join('L'));
  const bot = () => byId(m.agentId);

  function html() {
    const s = m.sheet;
    const n = esc(bot()?.name || 'Brok');
    const paths = s.marks.flatMap(k => k.lines).concat(line ? [line] : []);
    const drawn = m.state === 'mark' && m.view === 'now';
    const src = m.view === 'old' ? m.was : m.src;
    const stroke = paths
      .map(p => `<path d="${d(p.map(([x, y]) => [+(x * m.w).toFixed(1), +(y * m.h).toFixed(1)]))}"/>`)
      .join('');
    const tool = (id, icon, words) =>
      `<button type="button" class="${m.tool === id ? 'on' : ''}" data-mk="tool" data-v="${id}" aria-pressed="${m.tool === id}">${icon}${words}</button>`;
    const titles = {
      mark: [
        'Mark it up',
        `Draw or click on the picture, then say what should change. ${n} gets it all at once.`,
      ],
      busy: [`${n} is working on it`, 'You can close this. The new picture also lands in the chat.'],
      done: [m.view === 'old' ? 'The old one' : 'The new one', 'Both stay in the chat.'],
      none: [`${n} answered in the chat`, 'There is no new picture this time.'],
    }[m.state];
    const notes =
      s.marks
        .map(
          (k, i) =>
            `<div class="nt" data-k="n${k.id}"><i>${i + 1}</i><textarea rows="1" data-note="${k.id}" maxlength="600" placeholder="What should change here?" aria-label="Mark ${i + 1}: what should change here">${esc(k.text)}</textarea><button type="button" data-mk="drop" data-v="${k.id}" aria-label="Remove mark ${i + 1}">${CROSS}</button></div>`,
        )
        .join('') +
      `<div class="nt" data-k="all"><i class="all" aria-hidden="true">+</i><textarea rows="1" data-note="all" maxlength="600" placeholder="For the whole picture" aria-label="What should change in the whole picture">${esc(s.all)}</textarea></div>`;
    return `<section class="stg" aria-label="Picture"><div class="pic ${m.state === 'mark' ? '' : m.state === 'busy' ? 'busy' : 'done'}" data-k="pic" style="--r:${(m.w / m.h).toFixed(5)}">
      ${m.state === 'done' && m.view === 'now' ? `<img data-k="under" src="${esc(m.was)}" alt="">` : ''}<img data-k="i-${m.view}-${m.turn}" class="${m.state === 'done' && m.view === 'now' && m.fresh ? 'wipe' : ''}" src="${esc(src)}" alt="${esc(m.name)}" draggable="false">${m.state === 'done' && m.fresh && m.view === 'now' ? '<span class="edge" data-k="edge"></span>' : ''}
      ${drawn || m.state === 'busy' ? `<svg data-k="ink" viewBox="0 0 ${m.w} ${m.h}" preserveAspectRatio="none" aria-hidden="true">${stroke}</svg>${s.marks.map((k, i) => `<span class="pin" data-k="p${k.id}" style="left:${(k.x * 100).toFixed(2)}%;top:${(k.y * 100).toFixed(2)}%">${i + 1}</span>`).join('')}` : ''}</div>
      ${drawn ? `<div class="bar3" data-k="bar" role="toolbar" aria-label="Tools">${tool('draw', PEN, 'Draw')}${tool('pin', PIN, 'Comment')}<button type="button" data-mk="undo"${s.marks.length ? '' : ' disabled'}>${BACK}Undo</button></div>` : ''}</section>
      <aside class="sd" aria-label="Your notes"><h2 data-k="h-${m.state}-${m.view}">${titles[0]}</h2><p>${titles[1]}</p>${m.state === 'mark' ? `<div class="nts" data-k="notes">${notes}</div>` : '<div class="nts" data-k="gap"></div>'}
      <div class="end">${m.fault ? `<p class="bad" role="alert">${esc(m.fault)}</p>` : ''}${
        m.state === 'mark'
          ? `${m.noKey ? `<p>To repaint a picture, ${n} needs a key for a picture service.</p><button type="button" class="btn" data-mk="key">Add a key</button>` : ''}<button type="button" class="btn pri" data-mk="give"${m.sending ? ' disabled' : ''}>${m.sending ? 'Sending…' : `Give it to ${n}`}</button>`
          : m.state === 'done'
            ? `<button type="button" class="btn pri" data-mk="again">Mark it up again</button><button type="button" class="btn" data-mk="flip">${m.view === 'old' ? 'See the new one' : 'Go back to the old one'}</button>`
            : m.state === 'none'
              ? '<button type="button" class="btn pri" data-mk="close">See the answer</button><button type="button" class="btn" data-mk="again">Mark it up again</button>'
              : '<button type="button" class="btn" data-mk="close">Close</button>'
      }</div></aside>
      <button type="button" class="round out" data-mk="close" aria-label="Close" title="Close">${CROSS}</button>`;
  }
  const draw = () => {
    if (open1()) paint(box(), html());
  };
  const inkOnly = () => {
    const svg = box()?.querySelector('.pic svg');
    if (!svg || !line) return;
    let p = svg.querySelector('[data-now]');
    if (!p) {
      p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      p.dataset.now = 1;
      svg.append(p);
    }
    p.setAttribute('d', d(line.map(([x, y]) => [x * m.w, y * m.h])));
  };
  const load = src =>
    new Promise((ok, no) => {
      const i = new Image();
      i.onload = () => ok(i);
      i.onerror = () => no(new Error('That picture could not be opened.'));
      i.src = src;
    });

  async function open(src, name) {
    const agentId = cur;
    let img;
    try {
      img = await load(src);
    } catch (e) {
      return toast(e.message);
    }
    const sheet = kept.get(src) || blank();
    kept.delete(src);
    kept.set(src, sheet);
    if (kept.size > KEPT) kept.delete(kept.keys().next().value);
    m = {
      agentId,
      src,
      was: src,
      name: name || 'Picture',
      w: img.naturalWidth || 1024,
      h: img.naturalHeight || 1024,
      sheet,
      tool: 'draw',
      state: 'mark',
      view: 'now',
      turn: 0,
      fault: '',
    };
    leaveLook();
    modal(
      '<div class="mkp" role="dialog" aria-modal="true" aria-label="Mark up a picture" tabindex="-1"></div>',
    );
    draw();
    wire(box());
    box().focus({ preventScroll: true });
    get('/brok/media')
      .then(r => {
        if (m && r) {
          m.noKey = !r.canEdit;
          draw();
        }
      })
      .catch(() => {});
  }
  const spot = e => {
    const r = box().querySelector('.pic').getBoundingClientRect();
    const c = v => Math.max(0, Math.min(1, v));
    return [c((e.clientX - r.left) / r.width), c((e.clientY - r.top) / r.height)];
  };
  let ids = 0;
  function add(x, y, lines) {
    const marks = m.sheet.marks;
    const last = marks.at(-1);
    if (lines.length && last?.lines.length && !last.text.trim()) last.lines.push(...lines);
    else if (marks.length >= MOST) {
      m.fault = `${MOST} marks is the most for one go.`;
      return draw();
    } else marks.push({ id: ++ids, x, y, lines, text: '' });
    m.fault = '';
    draw();
    box()
      .querySelector(`[data-note="${marks.at(-1).id}"]`)
      ?.focus();
  }
  function wire(root) {
    root.addEventListener('pointerdown', e => {
      if (!e.target.closest('.pic') || m.state !== 'mark' || e.button || line) return;
      e.preventDefault();
      const p = spot(e);
      if (m.tool === 'pin') return add(p[0], p[1], []);
      line = [p];
      e.target.closest('.pic').setPointerCapture(e.pointerId);
      inkOnly();
    });
    root.addEventListener('pointermove', e => {
      if (!line) return;
      const p = spot(e);
      const q = line.at(-1);
      if (Math.hypot((p[0] - q[0]) * m.w, (p[1] - q[1]) * m.h) < Math.max(m.w, m.h) / 400) return;
      line.push(p);
      inkOnly();
    });
    const up = () => {
      if (!line) return;
      const l = line;
      line = null;
      box()?.querySelector('[data-now]')?.remove();
      const top = l.reduce((a, p) => (p[1] < a[1] ? p : a));
      add(top[0], top[1], [l]);
    };
    root.addEventListener('pointerup', up);
    root.addEventListener('pointercancel', () => {
      line = null;
      draw();
    });
    root.addEventListener('input', e => {
      const id = e.target.dataset.note;
      if (!id) return;
      if (id === 'all') m.sheet.all = e.target.value;
      else m.sheet.marks.find(k => k.id === +id).text = e.target.value;
    });
    root.addEventListener('click', e => {
      const b = e.target.closest('[data-mk]');
      if (b) ACTS[b.dataset.mk]?.(b.dataset.v);
    });
    root.addEventListener('keydown', e => {
      if (e.key === 'z' && (e.metaKey || e.ctrlKey) && !e.target.matches('textarea')) {
        e.preventDefault();
        ACTS.undo();
      }
      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey) && m.state === 'mark') ACTS.give();
      if (e.key === 'Tab') {
        const l = [...root.querySelectorAll('button:not(:disabled),textarea')];
        const edge = e.shiftKey ? l[0] : l.at(-1);
        if (document.activeElement === edge || (document.activeElement === root && e.shiftKey)) {
          e.preventDefault();
          (e.shiftKey ? l.at(-1) : l[0]).focus();
        }
      }
    });
  }
  async function picture() {
    const img = await load(m.src);
    const k = Math.min(1, SIDE / Math.max(m.w, m.h));
    const c = document.createElement('canvas');
    c.width = Math.round(m.w * k);
    c.height = Math.round(m.h * k);
    const g = c.getContext('2d');
    const u = Math.max(c.width, c.height) / 100;
    g.drawImage(img, 0, 0, c.width, c.height);
    g.lineCap = g.lineJoin = 'round';
    g.strokeStyle = '#ff2d96';
    g.lineWidth = u * 0.6;
    for (const l of m.sheet.marks.flatMap(x => x.lines)) {
      g.beginPath();
      l.forEach(([x, y], i) =>
        i ? g.lineTo(x * c.width, y * c.height) : g.moveTo(x * c.width, y * c.height),
      );
      if (l.length === 1) g.lineTo(l[0][0] * c.width + 0.1, l[0][1] * c.height);
      g.stroke();
    }
    m.sheet.marks.forEach((x, i) => {
      g.beginPath();
      g.arc(x.x * c.width, x.y * c.height, u * 2, 0, 7);
      g.fillStyle = '#d81b7a';
      g.fill();
      g.lineWidth = u * 0.4;
      g.strokeStyle = '#fff';
      g.stroke();
      g.fillStyle = '#fff';
      g.font = `600 ${u * 2.2}px system-ui`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(i + 1, x.x * c.width, x.y * c.height);
    });
    return new Promise((ok, no) =>
      c.toBlob(b => (b ? ok(b) : no(new Error('The marks could not be saved.'))), 'image/png'),
    );
  }
  async function put(blob, name) {
    const { token, url } = await api('upload-begin', { agentId: m.agentId, name, size: blob.size });
    await putFile(url, blob, {});
    return (await api('upload-done', { token })).path;
  }
  function pathOf(src) {
    try {
      const u = new URL(src, location.href);
      return u.pathname === '/brok/app/file' ? u.searchParams.get('path') : '';
    } catch {
      return '';
    }
  }
  const ACTS = {
    close: () => closeModal(),
    tool: v => {
      m.tool = v;
      draw();
    },
    undo: () => {
      const l = m.sheet.marks;
      const k = l.at(-1);
      if (!k) return;
      if (k.lines.length > 1) k.lines.pop();
      else l.pop();
      draw();
    },
    drop: v => {
      m.sheet.marks = m.sheet.marks.filter(k => k.id !== +v);
      draw();
    },
    key: () => {
      closeModal();
      openSettings('keys');
    },
    flip: () => {
      m.view = m.view === 'old' ? 'now' : 'old';
      m.fresh = false;
      draw();
    },
    again: () => {
      if (m.state === 'done' && m.view === 'old') m.src = m.was;
      m.was = m.src;
      m.sheet = blank();
      kept.set(m.src, m.sheet);
      Object.assign(m, { state: 'mark', view: 'now', turn: m.turn + 1, fresh: false, fault: '' });
      load(m.src).then(i => {
        m.w = i.naturalWidth || m.w;
        m.h = i.naturalHeight || m.h;
        draw();
      });
    },
    give: async () => {
      const s = m.sheet;
      const me = m;
      if (m.sending) return;
      const empty = s.marks.findIndex(k => !k.text.trim());
      if (!s.marks.length && !s.all.trim()) {
        m.fault = 'Mark a spot or write what should change first.';
        draw();
        return box().querySelector('[data-note="all"]').focus();
      }
      if (empty >= 0) {
        m.fault = `Say what should change at mark ${empty + 1}.`;
        draw();
        return box().querySelector(`[data-note="${s.marks[empty].id}"]`).focus();
      }
      m.sending = true;
      m.fault = '';
      draw();
      try {
        const name =
          m.name
            .replace(/\.[a-z0-9]+$/i, '')
            .replace(/[^\w -]+/g, ' ')
            .trim()
            .slice(0, 40) || 'picture';
        const real =
          pathOf(m.src) ||
          (await put(
            await (await fetch(m.src)).blob(),
            `${name}.${/^data:image\/(png|webp|gif)/.exec(m.src)?.[1] || 'jpg'}`,
          ));
        const shown = s.marks.length ? await put(await picture(), `${name}, marked.png`) : real;
        const text = [...s.marks.map((k, i) => `${i + 1}. ${k.text.trim()}`), s.all.trim()]
          .filter(Boolean)
          .join('\n');
        const where = s.marks
          .map((k, i) => `${i + 1} at ${Math.round(k.x * 100)}%, ${Math.round(k.y * 100)}%`)
          .join('; ');
        const tail = `(Picture marks: change the picture at ${real}. ${where ? `The attached copy shows my marks in pink with their numbers. From the left and the top they are: ${where}. ` : ''}Make a new version with generate_image, with reference set to that path. Keep everything I did not mention as it is, leave my marks out of the result, and send me the new picture here.)`;
        me.sentAt = Date.now();
        me.state = 'busy';
        await api('send', {
          agentId: me.agentId,
          text: `${text}\n\n${tail}`,
          attachments: [{ path: shown, name: s.marks.length ? `${name}, marked.png` : me.name }],
        });
      } catch (e) {
        me.state = 'mark';
        me.fault = e.message || 'It could not be sent. Try again.';
      }
      me.sending = false;
      if (m === me) draw();
    },
  };
  function news(agentId, list) {
    if (!m || m.state !== 'busy' || agentId !== m.agentId || !open1()) return;
    const hit = list.findLast(
      r =>
        r.b.kind === 'send-message' &&
        r.b.message?.type === 'attachment' &&
        (isImg(r.b.message.url) || isImg(r.b.message.name)) &&
        r.b.timestampMs >= m.sentAt,
    );
    if (!hit) return;
    const src = fileUrl(hit.b.message.url);
    const me = m;
    load(src)
      .then(i => {
        if (m !== me || me.state !== 'busy') return;
        Object.assign(me, {
          was: me.src,
          src,
          name: hit.b.message.name,
          w: i.naturalWidth || me.w,
          h: i.naturalHeight || me.h,
          state: 'done',
          view: 'now',
          turn: me.turn + 1,
          fresh: true,
        });
        draw();
      })
      .catch(() => {});
  }
  let ending = 0;
  function live(agentId) {
    clearTimeout(ending);
    if (m?.state === 'busy' && agentId === m.agentId && !isLive(agentId))
      ending = setTimeout(() => {
        if (m?.state === 'busy' && !isLive(m.agentId)) {
          m.state = 'none';
          draw();
        }
      }, 1200);
  }
  document.addEventListener('click', e => {
    if (!e.target.closest('[data-markup]')) return;
    const i = e.target.closest('.look').querySelector('img');
    open(i.getAttribute('src'), i.alt);
  });
  return {
    open,
    news,
    live,
    clean: t => t.replace(TAIL, ''),
    get state() {
      return m?.state;
    },
  };
})();
