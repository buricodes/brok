(() => {
  const GAP = 8;
  const bar = document.createElement('div');
  bar.id = 'picked';
  bar.setAttribute('role', 'toolbar');
  bar.setAttribute('aria-label', 'The words you selected');
  bar.innerHTML =
    '<button type="button" data-pick="quote">Quote</button><button type="button" data-pick="explain">Explain this</button><button type="button" data-pick="copy">Copy</button><button type="button" data-pick="x" hidden>Post on X</button>';
  document.body.append(bar);
  let held = null;
  let down = false;
  const hide = () => {
    held = null;
    bar.classList.remove('show');
  };
  const messageAt = n => (n?.nodeType === 1 ? n : n?.parentElement)?.closest('#rows .msg');
  function speaker(msg) {
    const row = msg.closest('.row');
    if (row.classList.contains('me')) return S.name || 'Me';
    const id = row.querySelector('[data-quote]')?.dataset.quote;
    return quoteWho.get(id) || byId(cur)?.name || 'Brok';
  }
  function read() {
    const sel = getSelection();
    const text = sel.toString().trim();
    if (view !== 'chat' || sel.isCollapsed || !text) return null;
    const from = messageAt(sel.anchorNode);
    const to = messageAt(sel.focusNode);
    if (!from && !to) return null;
    const boxes = [...sel.getRangeAt(0).getClientRects()].filter(b => b.width > 1);
    if (!boxes.length) return null;
    const row =
      from &&
      from === to &&
      !from.closest('.row').classList.contains('me') &&
      from.closest('.row').querySelector('[data-quote]')?.dataset.quote;
    return { text, row, who: speaker(from || to), first: boxes[0], last: boxes.at(-1) };
  }
  function place() {
    if (down) return;
    const p = read();
    if (!p) return hide();
    const room = $('chat').getBoundingClientRect();
    const above = p.first.top - GAP > room.top + 60;
    const edge = above ? p.first : p.last;
    if (above ? p.first.top > room.bottom : p.last.bottom > room.bottom || p.last.bottom < room.top)
      return hide();
    held = p;
    bar.querySelector('[data-pick=x]').hidden = !p.row || !BrokX.can(sayText.get(p.row));
    bar.classList.add('show');
    bar.classList.toggle('under', !above);
    const w = bar.offsetWidth;
    const h = bar.offsetHeight;
    const x = Math.max(8, Math.min(innerWidth - w - 8, edge.left + edge.width / 2 - w / 2));
    bar.style.left = x + 'px';
    bar.style.top = (above ? edge.top - h - GAP : edge.bottom + GAP) + 'px';
  }
  let queued = 0;
  const soon = () => {
    cancelAnimationFrame(queued);
    queued = requestAnimationFrame(place);
  };
  document.addEventListener('selectionchange', soon);
  addEventListener(
    'pointerdown',
    e => {
      if (!bar.contains(e.target)) {
        down = true;
        hide();
      }
    },
    true,
  );
  addEventListener(
    'pointerup',
    () => {
      down = false;
      soon();
    },
    true,
  );
  addEventListener(
    'pointercancel',
    () => {
      down = false;
    },
    true,
  );
  addEventListener('resize', soon);
  $('chat').addEventListener(
    'scroll',
    () => {
      if (held) soon();
    },
    { passive: true },
  );
  addEventListener(
    'keydown',
    e => {
      if (e.key === 'Escape' && held) {
        getSelection().removeAllRanges();
        hide();
        e.stopPropagation();
      }
    },
    true,
  );
  bar.addEventListener('pointerdown', e => e.preventDefault());
  bar.addEventListener('click', async e => {
    const act = e.target.closest('[data-pick]')?.dataset.pick;
    const p = held;
    if (!act || !p) return;
    e.stopPropagation();
    if (act === 'x') BrokX.make(p.row, p.text);
    else if (act === 'copy') {
      await navigator.clipboard.writeText(p.text);
      toast('Copied');
    } else if (addQuote(p.who, p.text) && act === 'explain' && !$('input').value.trim()) {
      $('input').value = 'Explain this to me';
      grow();
      renderComposer();
      send();
    }
    getSelection().removeAllRanges();
    hide();
  });
})();
