window.BrokSavings = (() => {
  const { esc, button, face } = Kit;
  const { D, load, draw, problem } = BrokSettings;
  const COLOURS = ['#ff2d96', '#ff9fcf', '#8f8f94', '#5f5f64', '#3f3f43'];
  const u = { fault: '', busy: '', read: '' };
  const pct = x => (x > 0 && x < 0.01 ? 'under 1%' : `${Math.round(x * 100)}%`);
  const mins = ms => {
    const m = Math.max(1, Math.round(ms / 60_000));
    return `${m} ${m === 1 ? 'minute' : 'minutes'}`;
  };
  const usd = v => '$' + (v || 0).toFixed(2);
  const botOf = id => D.usage?.bots.find(b => b.id === id) || { id, name: 'A Bot', color: 'gray', shape: '' };
  const nameOf = p =>
    p.kind === 'routine'
      ? `${p.bot}: ${p.name}`
      : {
          chats: 'Your chats',
          routines: p.lone ? 'Routines' : 'Other routines',
          rest: 'Bots asking each other',
        }[p.kind];

  function barHtml(parts) {
    const lone = !parts.some(p => p.kind === 'routine');
    return `<div class="svb" role="img" aria-label="${esc(parts.map(p => `${nameOf({ ...p, lone })} ${pct(p.share)}`).join(', '))}">${parts.map((p, i) => `<span style="flex:${p.share.toFixed(4)} 1 0;background:${COLOURS[i]};animation-delay:${i * 60}ms"></span>`).join('')}</div>
      <ul class="svl">${parts.map((p, i) => `<li><i style="background:${COLOURS[i]}"></i><span>${esc(nameOf({ ...p, lone }))} <b class="num">${pct(p.share)}</b></span></li>`).join('')}</ul>`;
  }
  const act = (name, words, t, cls = '') => button(name, words, { v: t.id, cls, off: u.busy === t.id });
  function shell(t, title, text, acts, { extra = '', bad = false } = {}) {
    return `<section class="tp${extra ? ' wide' : ''}" data-k="${t.kind}-${esc(t.id)}">${face(botOf(t.bot), D.usage?.main, 40)}<div><h4>${title}</h4>${text ? `<p${bad ? ' class="bad"' : ''} role="status">${text}</p>` : ''}</div>${extra ? `<div class="tpx">${extra}</div>` : ''}${acts ? `<div class="tpa">${acts}</div>` : ''}</section>`;
  }
  function compare(t) {
    const a = t.normal;
    const b = t.trial;
    const top = Math.max(a?.costUsd || 0, b.costUsd, 0.0001);
    const open = u.read === t.id;
    const line = (name, x, hot) =>
      `<div><span>${name}</span><i${hot ? ' class="hot"' : ''} style="width:${Math.max(1, (x.costUsd / top) * 100).toFixed(1)}%"></i><span>${usd(x.costUsd)}, ${mins(x.ms)}</span></div>`;
    return `<div class="cm num">${a ? line('Usual run', a) : ''}${line('Trial run', b, true)}</div>${open ? `<div class="rd"><div><h5>What the last usual run said</h5><p tabindex="0">${esc(t.normalSaid || 'No report was kept.')}</p></div><div><h5>What the trial run said</h5><p tabindex="0">${esc(b.said || 'It had nothing to report.')}</p></div></div>` : ''}`;
  }
  function lightTip(t) {
    const n = esc(botOf(t.bot).name);
    const r = `“${esc(t.name)}”`;
    if (t.status === 'ask')
      return shell(
        t,
        `${n}’s ${r} is ${pct(t.share)} of all usage`,
        `Every run, ${n} opens the same pages by hand, about ${t.steps} steps. A small script can open them without AI, so ${n} only reads what is new.`,
        act('saveTry', 'Try it once', t, 'pri'),
        {
          extra: `<div class="fl"><div><i></i><u></u><b>A script opens the pages</b><span>No AI, nothing used</span></div><div><i></i><u></u><b>Brok leaves out old items</b><span>What ${n} read before</span></div><div><i class="hot"></i><b>${n} reads the rest</b><span>And works as always</span></div></div>`,
        },
      );
    if (t.status === 'writing')
      return shell(
        t,
        `${n} is writing the script for ${r}`,
        'You can leave this page. A trial run follows, then you decide.',
        '',
      );
    if (t.status === 'trial')
      return shell(
        t,
        `Trial run of ${r}`,
        `This is a real run, so ${n} may post or send what it always does.`,
        '',
      );
    if (t.status === 'ready')
      return shell(
        t,
        `The trial run of ${r} is done`,
        `The script found ${t.trial.fetched ?? 0} items, ${t.trial.fresh ?? 0} of them new. Everything counts as new the first time, so later runs have less to read.`,
        `${act('saveUse', 'Use the lighter way', t, 'pri')}${act('saveLeave', 'Keep it as it is', t)}${act('saveRead', u.read === t.id ? 'Hide the reports' : 'Compare the reports', t, 'q')}`,
        { extra: compare(t) },
      );
    if (t.status === 'on')
      return shell(
        t,
        `${r} runs the lighter way`,
        t.fault
          ? `The script broke last time, so ${n} did it the old way and is repairing it.`
          : 'If the script ever breaks, the old way takes over.',
        act('saveUndo', 'Undo', t),
        { bad: !!t.fault },
      );
    if (t.status === 'off')
      return shell(
        t,
        `${r} is back to the old way`,
        'The script broke 3 times in a row.',
        `${act('saveTry', 'Try again', t)}${act('saveLeave', 'Leave it', t, 'q')}`,
      );
    return shell(
      t,
      `The lighter way did not work for ${r}`,
      `${esc(t.why || '')} Nothing about the routine has changed.`,
      `${act('saveTry', 'Try again', t)}${act('saveLeave', 'Leave it', t, 'q')}`,
      { bad: true },
    );
  }
  const TIPS = {
    light: lightTip,
    daily: t =>
      t.status === 'on'
        ? shell(
            t,
            `“${esc(t.name)}” now runs ${esc(t.when.charAt(0).toLowerCase() + t.when.slice(1))}`,
            '',
            act('saveDailyUndo', 'Undo', t),
          )
        : shell(
            t,
            `${esc(botOf(t.bot).name)}’s “${esc(t.name)}” found nothing ${t.quiet} times out of ${t.of}`,
            `Once a day would use about ${t.less} times less.`,
            act('saveDaily', 'Make it daily', t),
          ),
    long: t => {
      const n = esc(botOf(t.bot).name);
      return t.status === 'busy'
        ? shell(
            t,
            `${n} is writing down what matters`,
            'Then your chat starts lighter. Everything stays in the chat for you to read.',
            '',
          )
        : t.status === 'on'
          ? shell(
              t,
              `Your chat with ${n} is lighter now`,
              `${n} kept its character, its memories and notes on the work so far.`,
              '',
            )
          : shell(
              t,
              `Your chat with ${n} has grown very long`,
              `${n} reads all of it before every answer. It can keep what matters and start lighter.`,
              act('saveFresh', 'Start lighter', t),
            );
    },
  };
  function html() {
    const S = D.savings;
    if (!S) return problem('savings') || '';
    if (!S.parts.length) return '';
    return `<div class="svg0"><div class="sec"><h3>Where it goes</h3><p>All work of your Bots in the last 14 days.</p>${barHtml(S.parts)}</div>
      <div class="sec"><h3>Ways to save</h3><p>${S.tips.length ? 'Worked out from past runs, without AI. Nothing changes until you say so.' : 'Nothing stands out right now. Brok keeps looking.'}</p>${u.fault ? `<p class="warn" role="alert">${esc(u.fault)}</p>` : ''}<div>${S.tips.map(t => TIPS[t.kind](t)).join('')}</div></div></div>`;
  }
  const run = op => async id => {
    if (u.busy) return;
    u.busy = id;
    u.fault = '';
    draw();
    try {
      D.savings = await api(op, { id });
    } catch (e) {
      u.fault = e.message;
    }
    u.busy = '';
    draw();
  };
  const does = {
    saveTry: run('save-try'),
    saveUse: run('save-use'),
    saveUndo: run('save-undo'),
    saveLeave: run('save-leave'),
    saveDaily: run('save-daily'),
    saveDailyUndo: run('save-daily-undo'),
    saveFresh: run('save-fresh'),
    saveRead: id => {
      u.read = u.read === id ? '' : id;
      draw();
    },
  };
  let soon = 0;
  const news = () => {
    clearTimeout(soon);
    soon = setTimeout(() => {
      if ($('modal').classList.contains('show') && D.savings) load('savings');
    }, 300);
  };
  return { html, does, news };
})();
