(() => {
  const plain = b =>
    b.kind === 'send-message'
      ? b.message?.type === 'text'
        ? b.message.content
        : ''
      : b.kind === 'message'
        ? b.content
        : '';
  const fail = e => toast(e?.message || 'That did not work');
  const ask = (op, body, done) => async () => {
    const r = await api(op, body);
    toast(typeof done === 'function' ? done(r) : done);
  };
  const copy =
    (text, done = 'Copied') =>
    async () => {
      await navigator.clipboard.writeText(text);
      toast(done);
    };
  const others = id => S.agents.filter(a => a.id !== id);
  const pickBot = (skip, run) =>
    others(skip)
      .slice(0, 12)
      .map(a => ({
        label: a.name,
        face: a.room || a.avatarUrl ? '' : blob(a),
        icon: 'chat',
        run: () => run(a),
      }));
  const quoteTo = async (a, who, text) => {
    if (cur !== a.id || view !== 'chat') await openAgent(a.id);
    addQuote(who, text, 1200);
  };
  const write = text => {
    $('input').value = text;
    grow();
    renderComposer();
    $('input').focus();
  };
  const remember = text => ask('remember', { agentId: cur, text }, r => r.text);
  const asTask = text => ask('task-add', { agentId: cur, text }, 'Added to Tasks');
  const freshChat = id => async () => {
    await api('fresh', { agentId: id });
    toast('New conversation');
    openAgent(id);
  };

  function pathOf(el) {
    const held = el.closest('[data-path]')?.dataset.path;
    if (held) return held;
    const seen =
      el.closest('[data-look]')?.dataset.look ||
      el.closest('a.att')?.getAttribute('href') ||
      el.closest('img.img,video.img')?.getAttribute('src') ||
      '';
    try {
      return seen.startsWith('/brok/app/file') ? new URL(seen, location.href).searchParams.get('path') : '';
    } catch {
      return '';
    }
  }
  function fileMenu(path, el) {
    const name = path.split('/').filter(Boolean).pop() || path;
    const shown = el.closest('[data-look],img.img');
    return {
      title: name,
      items: [
        shown ? { label: 'Look closer', icon: 'search', run: () => shown.click() } : null,
        shown && !byId(cur)?.room && shown.dataset.kind !== 'video' && /\.(png|jpe?g|webp|gif)$/i.test(name)
          ? { label: 'Mark it up', icon: 'edit', run: () => BrokMarkup.open(fileUrl(path), name) }
          : null,
        { label: 'Open', icon: 'open', run: () => api('reveal', { path, agentId: cur, open: true }) },
        { label: 'Show in Finder', icon: 'folder', run: () => api('reveal', { path, agentId: cur }) },
        {
          label: 'Give it to a Bot',
          icon: 'chat',
          sub: () =>
            pickBot('', async a => {
              await openAgent(a.id);
              pending.push({ path, name });
              drawChips();
              renderComposer();
              $('input').focus();
            }),
        },
        { label: 'Copy its path', icon: 'copy', run: copy(path, 'Path copied') },
        path.startsWith('/') && /\.[a-z0-9]{1,8}$/i.test(name)
          ? {
              label: 'Move to Trash',
              icon: 'trash',
              risky: true,
              run: ask('trash', { path, agentId: cur }, `${name} is in the Trash`),
            }
          : null,
      ],
    };
  }
  function messageMenu(r) {
    const b = r.b;
    const text = String(plain(b) || '').trim();
    if (!text) return null;
    const mine = b.kind === 'message' && b.role === 'user' && !b.fromAgent;
    const who = b.fromAgent?.name || b.author?.name || byId(cur)?.name || 'Brok';
    if (mine)
      return {
        title: 'Your message',
        items: [
          { label: 'Edit and send again', icon: 'edit', run: () => write(splitQuote(text)?.rest || text) },
          { label: 'Copy', icon: 'copy', run: copy(text) },
          {
            label: 'Make it a routine',
            icon: 'clock',
            run: () => write(`Make this a routine, every morning at 9: ${splitQuote(text)?.rest || text}`),
          },
          { label: 'Make it a task', icon: 'tick', run: asTask(text) },
          {
            label: 'Send to another Bot',
            icon: 'chat',
            sub: () => pickBot(cur, a => quoteTo(a, S.name || 'Me', text)),
          },
        ],
      };
    sayText.set(r.id, text);
    quoteWho.set(r.id, who);
    return {
      title: `Message from ${who}`,
      items: [
        { label: 'Reply', icon: 'reply', run: () => quoteMsg(r.id) },
        { label: 'Copy', icon: 'copy', run: copy(text) },
        {
          label: reading?.id === r.id ? 'Stop reading' : 'Read aloud',
          icon: 'speak',
          run: () => readAloud(r.id),
        },
        { label: 'Remember this', icon: 'pin', run: remember(text) },
        { label: 'Send to another Bot', icon: 'chat', sub: () => pickBot(cur, a => quoteTo(a, who, text)) },
        { label: 'Make it a task', icon: 'tick', run: asTask(text) },
        byId(cur)?.room
          ? null
          : { label: 'Make it a post for X', icon: 'edit', run: () => BrokX.make(r.id, '') },
      ],
    };
  }
  function pickedMenu(text) {
    return {
      title: 'The words you selected',
      items: [
        { label: 'Copy', icon: 'copy', run: copy(text) },
        {
          label: `Ask ${byId(cur)?.name || 'Brok'} about it`,
          icon: 'spark',
          run: () => quoteTo(byId(cur), 'Selected', text),
        },
        { label: 'Remember this', icon: 'pin', run: remember(text) },
        {
          label: 'Send to another Bot',
          icon: 'chat',
          sub: () => pickBot(cur, a => quoteTo(a, byId(cur)?.name || 'Brok', text)),
        },
      ],
    };
  }
  async function runRoutine(a, x, y) {
    const list = (await api('overview')).routines.filter(r => r.agentId === a.id);
    const start = r => ask('routine-run', { id: r.automationId }, `${r.name} started`);
    if (!list.length) return toast(`${a.name} has no routines yet`);
    if (list.length === 1) return start(list[0])();
    window.CtxMenu.open({
      x,
      y,
      title: 'Run which routine?',
      items: list.slice(0, 12).map(r => ({ label: r.name, icon: 'play', run: start(r) })),
      onError: fail,
    });
  }
  function botMenu(a, x, y) {
    const busy = isLive(a.id);
    const main = a.id === S.main;
    const there = async f => {
      await openAgent(a.id);
      return f();
    };
    if (a.room)
      return {
        title: a.name,
        items: [
          { label: 'Open the room', icon: 'chat', run: () => openAgent(a.id) },
          { label: 'About', icon: 'info', run: () => there(() => openSide('info')) },
          { label: 'New conversation', icon: 'fresh', risky: true, run: freshChat(a.id) },
          { label: 'Delete room and its chat', icon: 'trash', risky: true, run: () => dropBot(a) },
        ],
      };
    return {
      title: busy ? `${a.name} is working` : a.paused ? `${a.name} is paused` : a.name,
      items: [
        a.avatarUrl ? null : { label: 'Change its look', icon: 'edit', run: () => editLook(a) },
        {
          label: busy ? 'Watch what it is doing' : 'Open computer',
          icon: 'screen',
          run: () => there(() => openSide('computer')),
        },
        busy
          ? {
              label: 'Stop the job',
              icon: 'stop',
              risky: true,
              run: ask('interrupt', { agentId: a.id }, 'Stopped'),
            }
          : { label: 'Run a routine now', icon: 'play', run: () => runRoutine(a, x, y) },
        main
          ? null
          : a.paused
            ? {
                label: 'Resume',
                icon: 'play',
                run: ask('bot-pause', { id: a.id, paused: false }, `${a.name} is back on`),
              }
            : {
                label: 'Pause',
                icon: 'pause',
                risky: busy,
                run: ask('bot-pause', { id: a.id, paused: true }, `${a.name} is paused`),
              },
        main
          ? null
          : a.hidden
            ? { label: 'Show in the list again', icon: 'hide', run: () => hideBot(a, false) }
            : { label: 'Hide', icon: 'hide', run: () => hideBot(a, true) },
        main ? null : { label: `Share ${a.name}`, icon: 'open', run: () => openPage('share', { id: a.id }) },
        { label: 'New conversation', icon: 'fresh', risky: true, run: freshChat(a.id) },
        { label: `About ${a.name}`, icon: 'info', run: () => there(() => openSide('info')) },
        main ? null : { label: 'Delete Bot and its chat', icon: 'trash', risky: true, run: () => dropBot(a) },
      ],
    };
  }
  async function dropBot(a) {
    if (isLive(a.id)) await api('interrupt', { agentId: a.id }).catch(() => {});
    await api('bot-delete', { id: a.id });
    if (cur === a.id) closeSide();
    await BrokMore.gone(document.querySelector(`#listIn > [data-agent="${CSS.escape(a.id)}"]`));
    toast(`${a.name} is deleted`);
    await refresh();
    if (cur === a.id) openAgent(S.main);
  }
  const settle = (op, name, what, load) => async () => {
    await api(op, { id: name });
    toast(what);
    await BrokSettings.load(load);
  };
  function settingsMenu(t) {
    const D = BrokSettings.D;
    const rule = t.closest('.rlw');
    const login = t.closest('.sgr');
    const app = t.closest('.apr[data-k^="ap-"]');
    const file = t.closest('.gfr');
    if (rule) {
      const r = D.rules?.rules.find(x => x.id === rule.dataset.k);
      return (
        r && {
          title: r.does,
          items: [
            {
              label: 'Delete rule',
              icon: 'trash',
              risky: true,
              run: () => rule.querySelector('[data-do=ruleGone]')?.click(),
            },
          ],
        }
      );
    }
    if (login) {
      const l = D.signins?.logins.find(x => x.id === login.dataset.k);
      return (
        l && {
          title: l.name,
          items: [
            {
              label: 'Delete login',
              icon: 'trash',
              risky: true,
              run: settle('signin-remove', l.id, 'Login deleted', 'signins'),
            },
          ],
        }
      );
    }
    if (app) {
      const a = D.apps?.apps.find(x => 'ap-' + x.id === app.dataset.k);
      return a?.state === 'in'
        ? {
            title: a.name,
            items: [
              {
                label: `Disconnect ${a.name}`,
                icon: 'trash',
                risky: true,
                run: settle('app-remove', a.id, `${a.name} is disconnected`, 'apps'),
              },
            ],
          }
        : null;
    }
    const drop = t.closest('tr[data-k]')?.querySelector('[data-do=manage]') && t.closest('tr[data-k]');
    const acct = t.closest('.rw[data-k]')?.querySelector('[data-do=dropAcct]');
    if (drop) {
      const name = drop.querySelector('th b').textContent;
      return {
        title: name,
        items: [
          {
            label: `Remove the ${name} key`,
            icon: 'trash',
            risky: true,
            run: async () => {
              await api('key-remove', { id: drop.dataset.k });
              toast('Key removed');
              BrokSettings.load('media');
              await BrokSettings.load('keys');
            },
          },
        ],
      };
    }
    if (acct)
      return {
        title: acct.closest('.rw').querySelector('b').textContent,
        items: [
          {
            label: 'Sign out and remove',
            icon: 'trash',
            risky: true,
            run: async () => {
              await post('/brok/accounts/remove', { id: acct.dataset.v });
              toast('Account removed');
              await BrokSettings.load('accounts');
            },
          },
        ],
      };
    return (
      file && {
        title: 'Google file',
        items: [
          {
            label: 'Take it away from your Bots',
            icon: 'trash',
            risky: true,
            run: settle('gfiles-remove', file.dataset.k, 'Your Bots can no longer use it', 'gfiles'),
          },
        ],
      }
    );
  }
  function sideMenu(t) {
    const note = t.closest('.bg-item')?.querySelector('[data-act=bg-remove]');
    const see = t.closest('.line.skill')?.querySelector('[data-skill]');
    const agentId = cur;
    if (note)
      return {
        title: 'Background',
        items: [{ label: 'Delete', icon: 'trash', risky: true, run: () => note.click() }],
      };
    return (
      see && {
        title: see.closest('.line').querySelector('b').textContent,
        items: [
          { label: 'Open', icon: 'open', run: () => BrokSkill.open({ agentId, id: see.dataset.skill }) },
          {
            label: 'Delete skill',
            icon: 'trash',
            risky: true,
            run: async () => {
              await api('skill-remove', { agentId, id: see.dataset.skill });
              await BrokMore.gone(see.closest('.line'));
              toast('Skill deleted');
            },
          },
        ],
      }
    );
  }
  const LISTS = [
    ['.meet .rw[data-k]', () => BrokMeet],
    ['.wt .rt[data-k^="r-"]', () => BrokRoutines],
    ['.wt .wi', () => BrokWatch],
    ['.tk .tbody .trow[data-id]:not(.plain)', () => BrokTasks],
    ['.pgl .pgi', () => BrokPages],
    ['.lbi[data-lib]', () => BrokLibrary],
  ];
  function rowMenu(t, x, y) {
    for (const [q, who] of LISTS) {
      const el = t.closest(q);
      if (el) return who().menuOf(el);
    }
    const id = t.closest('#list [data-agent]')?.dataset.agent;
    return id && byId(id) ? botMenu(byId(id), x, y) : null;
  }
  function chatMenu() {
    return {
      title: 'This chat',
      items: [
        { label: 'Find in this chat', icon: 'search', hint: '⌘F', run: openFind },
        window.brokWindow ? { label: 'Point at something', icon: 'point', run: pointAt } : null,
        { label: 'Add files', icon: 'folder', run: () => $('file').click() },
        { label: 'New conversation', icon: 'fresh', risky: true, run: freshChat(cur) },
      ],
    };
  }
  function boxMenu(box) {
    const from = box.selectionStart;
    const to = box.selectionEnd;
    const some = from !== to;
    const put = t => {
      box.focus();
      box.setSelectionRange(from, to);
      document.execCommand('insertText', false, t);
    };
    return {
      title: 'Your words',
      items: [
        {
          label: 'Cut',
          icon: 'cut',
          hint: '⌘X',
          off: !some,
          run: async () => {
            await navigator.clipboard.writeText(box.value.slice(from, to));
            box.focus();
            box.setSelectionRange(from, to);
            document.execCommand('delete');
          },
        },
        { label: 'Copy', icon: 'copy', hint: '⌘C', off: !some, run: copy(box.value.slice(from, to)) },
        {
          label: 'Paste',
          icon: 'paste',
          hint: '⌘V',
          run: async () => put(await navigator.clipboard.readText()),
        },
        {
          label: 'Select everything',
          icon: 'tick',
          hint: '⌘A',
          off: !box.value,
          run: () => {
            box.focus();
            box.select();
          },
        },
      ],
    };
  }

  function menuFor(t, x, y) {
    const box = t.closest('textarea,input[type=text],input:not([type])');
    if (box) return boxMenu(box);
    const lib = t.closest('[data-lib]');
    if (lib) return BrokLibrary.menuOf(lib);
    const path = pathOf(t);
    if (path) return fileMenu(path, t);
    const item = rowMenu(t, x, y) || settingsMenu(t) || sideMenu(t);
    if (item) return item;
    const words = String(getSelection() || '').trim();
    if (words && t.closest('#rows') && getSelection().containsNode(t, true)) return pickedMenu(words);
    if (t.closest('#identBtn') && byId(cur)) return botMenu(byId(cur), x, y);
    if (view !== 'chat' || !t.closest('#chat')) return null;
    let top = t;
    while (top && top.parentElement?.id !== 'rows') top = top.parentElement;
    const row = top?._k?.startsWith('r:') && t.closest('.msg') && rows.get(top._k.slice(2));
    return (row && messageMenu(row)) || chatMenu();
  }
  addEventListener('contextmenu', e => {
    if (!(e.target instanceof Element) || e.target.closest('iframe')) return;
    let { clientX: x, clientY: y } = e;
    if (!x && !y) {
      const r = e.target.getBoundingClientRect();
      x = r.left + Math.min(40, r.width / 2);
      y = r.top + r.height / 2;
    }
    const menu = menuFor(e.target, x, y);
    if (!menu) return;
    e.preventDefault();
    closeMenu();
    window.CtxMenu.open({ x, y, ...menu, onError: fail });
  });
  BrokMore.watch({ rows: [...LISTS.map(l => l[0]), '#list [data-agent]'].join(','), menu: rowMenu, fail });
})();
