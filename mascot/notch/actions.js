const inboxSend = (route, body) =>
  fetch(`${BASE}/brok/inbox/${route}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  }).catch(() => {});
const say3 = text => {
  flash = { text, until: Date.now() + 3000 };
  render();
};
function notchMenu(t) {
  const el = t.closest('[data-act]');
  const id = el?.dataset.id;
  const job =
    D.working.find(w => w.id === id) || (lastView === 'bot' && D.working.find(w => w.id === botView));
  const item = el?.dataset.act === 'ready' && D.ready.find(r => r.id === id);
  if (job)
    return {
      title: `${job.name} is ${job.word}`,
      items: [
        lastView === 'bot'
          ? null
          : {
              label: 'See every step',
              icon: 'search',
              run: () => {
                botView = job.id;
                render();
              },
            },
        { label: 'Watch its screen', icon: 'screen', run: () => openApp({ takeover: job.id }) },
        {
          label: job.id === D.main ? 'Tell it something' : 'Open the chat',
          icon: job.id === D.main ? 'mic' : 'chat',
          run: () => (job.id === D.main ? startTalk() : openApp({ bot: job.id })),
        },
        { label: 'Stop the job', icon: 'stop', risky: true, run: () => act('stop', { id: job.id }) },
      ],
    };
  if (item)
    return {
      title: item.title,
      items: [
        { label: 'Open', icon: 'open', run: () => act('ready', { id }) },
        { label: `Open ${item.botName}’s chat`, icon: 'chat', run: () => openApp({ bot: item.botId }) },
        {
          label: 'More like this',
          icon: 'thumb',
          run: async () => {
            await inboxSend('feedback', { id, verdict: 'more' });
            say3('More like this');
          },
        },
        {
          label: 'Mark as read',
          icon: 'tick',
          run: async () => {
            await inboxSend('read', { id });
            say3('Marked as read');
          },
        },
      ],
    };
  if (lastView === 'talk' || lastView === 'ask') return null;
  return {
    title: 'Brok',
    items: [
      { label: 'Talk to Brok', icon: 'mic', hint: '⌃ space', run: startTalk },
      { label: 'Type to Brok', icon: 'edit', run: () => window.mascot.typeTo() },
      { label: 'Open Brok', icon: 'open', hint: '⌃⌘O', run: () => openApp() },
      { label: 'Your day', icon: 'clock', run: () => openApp({ page: 'day' }) },
      {
        label: TR.on ? 'Stop translating' : 'Translate the chat',
        icon: 'lang',
        run: () => act(TR.on ? 'tr-off' : 'tr-on', {}),
      },
    ],
  };
}
notch.addEventListener('contextmenu', e => {
  e.preventDefault();
  const menu = window.CtxMenu && notchMenu(e.target);
  if (!menu) return;
  window.CtxMenu.open({ x: e.clientX, y: e.clientY, ...menu });
});
const openApp = t => {
  window.mascot.openApp(t || null);
  hovering = false;
  botView = null;
  render();
};
async function act(a, d, e) {
  e?.stopPropagation();
  const it = pendingItems[Number(d.i) || 0];
  if (a === 'talk') return startTalk();
  if (a === 'peek') return peekSay(d.key) ? openPeek(d.key) : startTalk();
  if (a.startsWith('day-')) return dayAct(a, d);
  if (a.startsWith('meet-'))
    return window.meetKit.act(a, { base: BASE, open: openApp, render, soon: refreshPending, tell: say3 });
  if (a === 'card-open') {
    cardW = Math.max(520, Math.round(parseFloat(notch.style.width) || 520));
    window.stage.reopen();
    return render();
  }
  if (a === 'mac-stop') return stopMac();
  if (a === 'tr-on') {
    trUntil = Date.now() + 15000;
    return window.mascot.setTranslate(true);
  }
  if (a === 'tr-off') {
    trUntil = 0;
    return window.mascot.setTranslate(false);
  }
  if (a === 'bot') {
    botView = d.id;
    return render();
  }
  if (a === 'back') {
    botView = null;
    return render();
  }
  if (a === 'app') return openApp();
  if (a === 'chat') return openApp({ bot: d.id });
  if (a === 'watch') return openApp({ takeover: d.id });
  if (a === 'stop') {
    post('BotService/InterruptAgentRun', { agentId: d.id }).catch(() => {});
    flash = { text: 'Stopped', until: Date.now() + 3000 };
    botView = null;
    return render();
  }
  if (a === 'allow' || a === 'deny') {
    const mem = it && it.kind === 'memory';
    await resolveApproval(a === 'allow' ? 1 : 2, it);
    flash = {
      text: a === 'allow' ? (mem ? 'Kept' : 'Allowed') : mem ? 'Discarded' : 'Denied',
      until: Date.now() + 3500,
    };
    return render();
  }
  if (a === 'pend-open') {
    attnUntil = 0;
    return openApp(it ? { bot: it.botId } : null);
  }
  if (a === 'later') {
    attnUntil = 0;
    askedLater = true;
    hushPop();
    return render();
  }
  if (a === 'ready') {
    fetch(`${BASE}/brok/inbox/read`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: d.id }),
    }).catch(() => {});
    return openApp({ page: 'inbox', item: d.id });
  }
  if (a === 'alert-open' && alertNow && alertNow.fault) {
    const page = alertNow.fault;
    dismissAlert();
    return openApp({ page: 'settings', view: page });
  }
  if (a === 'alert-open') {
    const { botId: b, page, item } = alertNow || {};
    dismissAlert();
    return openApp(page ? { page, item } : b ? { bot: b } : null);
  }
  if (a === 'alert-copy') {
    window.mascot.copyText(alertNow?.message || '');
    dismissAlert();
    return say3('Copied');
  }
  if (a === 'alert-later') return dismissAlert();
}
