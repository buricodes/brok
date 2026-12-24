window.BrokMore = (() => {
  const DOTS =
    '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>';
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const CSS_TEXT = `.more-dot { position:fixed; z-index:4; width:32px; height:32px; display:grid; place-items:center; padding:0; border:0; border-radius:50%; background:none; color:#a9a9ab; cursor:pointer; opacity:0; visibility:hidden; scale:.9; -webkit-app-region:no-drag; transition:opacity 120ms ease,scale 160ms cubic-bezier(.23,1,.32,1),background-color 120ms ease,color 120ms ease,visibility 0s 120ms; }
.more-dot::after { content:""; position:absolute; inset:-4px; border-radius:50%; }
.more-dot.on { opacity:1; visibility:visible; scale:1; transition-delay:0s; } .more-dot.in { background:#2a2a2d; color:#f5f5f5; } .more-dot.on:active { scale:.94; }
.more-dot:focus-visible { outline:2px solid #ff9fcf; outline-offset:2px; }
@media (hover:hover) { .more-dot:hover { background:#323235; color:#fff; } }
@media (prefers-reduced-motion:reduce) { .more-dot { transition:none; scale:1; } }`;
  let dot = null;
  let row = null;
  let wait = 0;
  let rows = '';
  let menu = null;
  let fail = null;
  let held = false;

  const lineOf = el => el.querySelector(':scope > .rth, :scope > .wr') || el;
  function place() {
    const r = lineOf(row).getBoundingClientRect();
    const card = row.matches('.pgi, .lbi');
    if (!r.width || r.bottom < 0 || r.top > innerHeight) return hide();
    const pane = row.closest('.side, aside, nav') || row.offsetParent;
    const edge = Math.min(innerWidth, pane?.getBoundingClientRect().right || innerWidth);
    const out = !card && !row.matches('[data-agent]') && r.right + 40 <= edge;
    const pin = row.matches('.lbi');
    dot.classList.toggle('in', !out);
    dot.style.left = (out ? r.right + 4 : r.right - (pin ? 74 : 38)) + 'px';
    dot.style.top = (card ? r.top + 6 : r.top + r.height / 2 - 16) + 'px';
  }
  function show(el) {
    clearTimeout(wait);
    if (held) return;
    row = el;
    place();
    if (row) dot.classList.add('on');
  }
  function hide() {
    clearTimeout(wait);
    row = null;
    dot.classList.remove('on');
  }
  const later = () => {
    clearTimeout(wait);
    if (!held) wait = setTimeout(hide, 140);
  };
  function openAt(el, x, y, from) {
    const m = menu(el, x, y);
    if (!m) return false;
    held = true;
    dot.setAttribute('aria-expanded', 'true');
    window.CtxMenu.open({
      x,
      y,
      ...m,
      onError: fail,
      onClose: () => {
        held = false;
        dot.setAttribute('aria-expanded', 'false');
        if (!dot.matches(':hover')) later();
        if (from?.isConnected) from.focus({ preventScroll: true });
      },
    });
    return true;
  }
  function watch(o) {
    ({ rows, menu, fail } = o);
    document.head.append(Object.assign(document.createElement('style'), { textContent: CSS_TEXT }));
    dot = Object.assign(document.createElement('button'), {
      type: 'button',
      className: 'more-dot',
      tabIndex: -1,
      innerHTML: DOTS,
    });
    dot.setAttribute('aria-label', 'More actions');
    dot.setAttribute('aria-haspopup', 'menu');
    dot.setAttribute('aria-expanded', 'false');
    document.body.append(dot);
    document.addEventListener('pointerover', e => {
      if (e.pointerType === 'touch') return;
      const el = e.target.closest?.(rows);
      if (el) show(el);
      else if (dot.contains(e.target)) clearTimeout(wait);
      else if (row) later();
    });
    document.addEventListener('pointerleave', later);
    document.addEventListener(
      'scroll',
      () => {
        if (row && !held) hide();
      },
      { capture: true, passive: true },
    );
    addEventListener('resize', hide);
    dot.addEventListener('click', e => {
      e.stopPropagation();
      if (!row?.isConnected) return hide();
      const r = dot.getBoundingClientRect();
      openAt(row, r.left, r.bottom + 4);
    });
    document.addEventListener('keydown', e => {
      if (!(e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10'))) return;
      const el = e.target.closest?.(rows);
      if (!el) return;
      const r = lineOf(el).getBoundingClientRect();
      if (openAt(el, r.left + 40, r.top + r.height / 2, e.target)) {
        e.preventDefault();
        e.stopPropagation();
      }
    });
  }
  async function gone(el) {
    if (!el?.isConnected) return;
    if (dot) hide();
    if (calm.matches) return;
    el.style.overflow = 'hidden';
    el.style.pointerEvents = 'none';
    const card = el.matches('.pgi, .lbi');
    const h = el.offsetHeight + 'px';
    await el
      .animate(
        card
          ? [
              { opacity: 1, transform: 'none' },
              { opacity: 0, transform: 'scale(.94)', filter: 'blur(4px)' },
            ]
          : [
              { height: h, minHeight: 0, opacity: 1 },
              { height: 0, minHeight: 0, paddingBlock: 0, opacity: 0, filter: 'blur(3px)' },
            ],
        { duration: card ? 200 : 260, easing: 'cubic-bezier(.2,0,0,1)' },
      )
      .finished.catch(() => {});
    el.style.overflow = el.style.pointerEvents = '';
    el.style.display = 'none';
  }
  const back = el => {
    if (el) el.style.display = '';
  };
  return { watch, gone, back, hide: () => dot && hide() };
})();
