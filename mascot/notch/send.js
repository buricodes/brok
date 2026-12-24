window.sendKit = (() => {
  const ACROSS = 84;
  const MOST_IN_ROW = 7;
  const CLOSED_HEIGHT = 32;
  const FAILED_MS = 4500;
  let view = null;
  let hot = '';
  let lastPaint = '';

  const bots = () => D.bots;
  const columns = () => Math.min(MOST_IN_ROW, Math.max(4, bots().length));

  function dropView() {
    const rows = bots()
      .map(
        (bot, index) =>
          `<div class="in" data-give="${esc(bot.id)}" style="--d:${Math.min(index, 8)}">${faceHtml(bot, 46)}<span>${esc(bot.name)}</span></div>`,
      )
      .join('');
    return {
      w: columns() * ACROSS + 56,
      r: 28,
      sh: 0.6,
      html: `<div class="give"><h2 class="in" style="--d:0">Drop it on a Bot</h2><div class="rw" style="--n:${columns()}">${rows}</div></div>`,
    };
  }
  const cardView = () => ({
    w: 460,
    h: Math.max(CLOSED_HEIGHT + 60, view.height + 30),
    r: 28,
    sh: 0.6,
    html: '<div class="giving"></div>',
  });
  function lineView(face, title, small) {
    return {
      w: 380,
      r: 26,
      sh: 0.5,
      html: `<div class="given" role="status">${face}<div class="in" style="--d:1"><b>${esc(title)}</b><small>${esc(small)}</small></div></div>`,
    };
  }
  const VIEWS = {
    drop: dropView,
    card: cardView,
    sent: () =>
      lineView(
        faceHtml(view.bot, 36, 'cheer'),
        `${view.bot.name} has it`,
        view.busy ? 'It reads this when its current step ends' : 'The answer comes here',
      ),
    failed: () => lineView(faceHtml(brokBot(), 36), 'That did not go through', view.text),
  };

  function paint() {
    if (view?.mode !== 'drop') return;
    const state = hot + content.childElementCount;
    if (state === lastPaint) return;
    lastPaint = state;
    for (const tile of content.querySelectorAll('[data-give]'))
      tile.classList.toggle('hot', tile.dataset.give === hot);
    const title = content.querySelector('.give h2');
    if (title) title.textContent = hot ? `Give it to ${botOf(hot).name}` : 'Drop it on a Bot';
  }
  function show(next) {
    if (next?.mode === 'dropEnd') {
      if (view?.mode !== 'drop') return;
      next = null;
    }
    view = next;
    hot = '';
    lastPaint = '';
    if (view?.mode === 'drop') hovering = false;
    if (view?.mode === 'failed') setTimeout(() => view === next && show(null), FAILED_MS);
    render();
  }

  function tileAt(x, y) {
    const tiles = [...content.querySelectorAll('[data-give]')];
    if (y > notch.getBoundingClientRect().bottom + 24) return '';
    const near = tiles
      .map(tile => {
        const box = tile.getBoundingClientRect();
        const across = Math.abs(x - box.left - box.width / 2);
        const down = y > box.bottom + 40 ? 1000 : Math.max(0, y - box.bottom);
        return { id: tile.dataset.give, across, down };
      })
      .filter(({ across }) => across <= ACROSS / 2 + 4)
      .sort((a, b) => a.down - b.down || a.across - b.across);
    return near[0]?.id || '';
  }
  function over(event) {
    if (view?.mode !== 'drop') return;
    event.preventDefault();
    hot = tileAt(event.clientX, event.clientY);
    event.dataTransfer.dropEffect = hot ? dropEffectFor(event.dataTransfer.effectAllowed) : 'none';
    paint();
  }
  const dropEffectFor = allowed =>
    /copy|all|uninitialized/i.test(allowed) ? 'copy' : /link/i.test(allowed) ? 'link' : 'move';

  async function carried(transfer) {
    const files = [...transfer.files].map(file => ({ file, path: window.mascot.pathOf(file) }));
    const given = {
      html: transfer.getData('text/html').slice(0, 400_000),
      link: transfer
        .getData('text/uri-list')
        .split(/\r?\n/)
        .find(line => line && !line.startsWith('#')),
      text: transfer.getData('text/plain'),
      paths: files.map(one => one.path).filter(Boolean),
    };
    const loose = files.filter(one => !one.path);
    given.files = await Promise.all(
      loose.map(async ({ file }) => ({
        name: file.name,
        bytes: new Uint8Array(await file.arrayBuffer()),
      })),
    );
    return given;
  }
  async function drop(event) {
    if (view?.mode !== 'drop') return;
    event.preventDefault();
    const botId = tileAt(event.clientX, event.clientY);
    if (!botId) return show(null);
    const reading = carried(event.dataTransfer);
    const face = content.querySelector(`[data-give="${CSS.escape(botId)}"] .face`);
    face?.classList.add('gulp');
    const [given] = await Promise.all([reading, new Promise(resolve => setTimeout(resolve, 260))]);
    show({ mode: 'card', height: 0 });
    window.mascot.dropped({ botId, ...given });
  }
  addEventListener('dragenter', over);
  addEventListener('dragover', over);
  addEventListener('drop', drop);
  window.mascot.onSendView?.(show);

  return { showing: () => !!view, draw: () => VIEWS[view.mode](), paint, show };
})();
