(() => {
  const css = `
.bdd { position:relative; display:inline-flex; }
.bdd-btn { display:inline-flex; align-items:center; justify-content:space-between; gap:10px; min-width:100%; height:34px; padding:0 10px 0 12px; border-radius:10px; border:.5px solid #ffffff14; background:#ffffff0a; color:#f5f5f5; font:inherit; font-size:14px; cursor:pointer; white-space:nowrap; transition:background .12s, border-color .12s; }
.bdd-btn:hover { background:#ffffff12; } .bdd-btn[aria-expanded="true"] { border-color:#ffffff33; background:#ffffff12; }
.bdd-btn:disabled { opacity:.45; cursor:default; } .bdd-btn:disabled:hover { background:#ffffff0a; }
.bdd-btn svg { flex:none; opacity:.6; transition:transform .15s; } .bdd-btn[aria-expanded="true"] svg { transform:rotate(180deg); }
.bdd-btn span { overflow:hidden; text-overflow:ellipsis; }
.bdd-menu { position:fixed; z-index:9999; min-width:180px; max-width:340px; max-height:min(420px, 70vh); overflow-y:auto; padding:5px; border-radius:16px; background:#1f1f1f; border:.5px solid #ffffff1f; box-shadow:0 12px 32px #00000080; opacity:0; transform:translateY(-4px) scale(.98); transform-origin:top; transition:opacity .12s, transform .12s; font:14px/20px -apple-system,system-ui,sans-serif; color:#f5f5f5; -webkit-font-smoothing:antialiased; }
.bdd-menu.up { transform-origin:bottom; transform:translateY(4px) scale(.98); } .bdd-menu.on { opacity:1; transform:none; }
.bdd-sec { padding:8px 10px 4px; font-size:12px; color:#f5f5f566; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.bdd-sep { height:.5px; margin:5px 6px; background:#ffffff14; }
.bdd-item { display:flex; align-items:center; gap:10px; height:32px; padding:0 10px; border-radius:10px; cursor:pointer; white-space:nowrap; }
.bdd-item.hl { background:#ffffff10; } .bdd-item .tx { flex:1; overflow:hidden; text-overflow:ellipsis; } .bdd-item .ck { width:14px; flex:none; opacity:0; } .bdd-item.sel .ck { opacity:1; }
.bdd-item .sub { color:#f5f5f566; font-size:12px; }
.bdd-menu::-webkit-scrollbar { width:0; }`;
  const CHEV =
    '<svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 3.8 5 6.3l2.5-2.5"/></svg>';
  const CHECK =
    '<svg class="ck" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7.3 5.8 10 11 4.2"/></svg>';
  const esc = t =>
    String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  let open = null;
  function close() {
    if (!open) return;
    const o = open;
    open = null;
    o.btn.setAttribute('aria-expanded', 'false');
    o.menu.classList.remove('on');
    setTimeout(() => o.menu.remove(), 130);
  }
  function show({ anchor, sections, value, onPick, up, align }) {
    close();
    const menu = document.createElement('div');
    menu.className = 'bdd-menu';
    menu.setAttribute('role', 'listbox');
    const items = [];
    sections.forEach((s, i) => {
      if (i && s.items.length) menu.insertAdjacentHTML('beforeend', '<div class="bdd-sep"></div>');
      if (s.label) menu.insertAdjacentHTML('beforeend', `<div class="bdd-sec">${esc(s.label)}</div>`);
      for (const it of s.items) {
        const el = document.createElement('div');
        el.className = 'bdd-item' + (it.value === value ? ' sel' : '');
        el.setAttribute('role', 'option');
        el.innerHTML = `${CHECK}<span class="tx">${esc(it.label)}</span>${it.sub ? `<span class="sub">${esc(it.sub)}</span>` : ''}`;
        el.onmouseenter = () => hl(items.indexOf(el));
        el.onclick = e => {
          e.stopPropagation();
          close();
          if (it.value !== value) onPick(it.value);
        };
        items.push(el);
        menu.appendChild(el);
      }
    });
    document.body.appendChild(menu);
    const r = anchor.getBoundingClientRect();
    const mh = menu.offsetHeight;
    const mw = Math.max(menu.offsetWidth, r.width);
    menu.style.minWidth = r.width + 'px';
    const goUp = up ?? (r.bottom + 6 + mh > innerHeight - 8 && r.top - 6 - mh > 8);
    menu.classList.toggle('up', goUp);
    menu.style.top = (goUp ? r.top - 6 - mh : r.bottom + 6) + 'px';
    let left = align === 'right' ? r.right - mw : r.left;
    left = Math.max(8, Math.min(left, innerWidth - mw - 8));
    menu.style.left = left + 'px';
    const btn = anchor;
    btn.setAttribute('aria-expanded', 'true');
    let at = Math.max(
      0,
      items.findIndex(el => el.classList.contains('sel')),
    );
    function hl(i) {
      items.forEach(el => el.classList.remove('hl'));
      at = i;
      if (items[i]) {
        items[i].classList.add('hl');
        items[i].scrollIntoView({ block: 'nearest' });
      }
    }
    hl(at);
    open = {
      btn,
      menu,
      key: e => {
        if (e.key === 'Escape') {
          e.preventDefault();
          close();
          btn.focus();
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          hl((at + 1) % items.length);
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          hl((at - 1 + items.length) % items.length);
        } else if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          items[at]?.click();
        }
      },
    };
    requestAnimationFrame(() => menu.classList.add('on'));
  }
  addEventListener('keydown', e => open?.key(e), true);
  addEventListener(
    'mousedown',
    e => {
      if (open && !open.menu.contains(e.target) && !open.btn.contains(e.target)) close();
    },
    true,
  );
  addEventListener('resize', close);
  addEventListener('blur', close);
  addEventListener(
    'scroll',
    e => {
      if (open && !open.menu.contains(e.target)) close();
    },
    true,
  );
  function sectionsOf(sel) {
    const out = [];
    let loose = null;
    for (const n of sel.children) {
      if (n.tagName === 'OPTGROUP') {
        loose = null;
        out.push({
          label: n.label,
          items: [...n.children].map(o => ({ value: o.value, label: o.textContent })),
        });
      } else {
        if (!loose) {
          loose = { label: '', items: [] };
          out.push(loose);
        }
        loose.items.push({ value: n.value, label: n.textContent });
      }
    }
    return out;
  }
  function enhance(sel) {
    if (sel.dataset.bdd) return;
    sel.dataset.bdd = '1';
    const wrap = document.createElement('span');
    wrap.className = 'bdd';
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'bdd-btn';
    btn.setAttribute('aria-haspopup', 'listbox');
    btn.setAttribute('aria-expanded', 'false');
    let shown = null;
    const paint = () => {
      const t = (sel.selectedOptions[0]?.textContent || '') + '|' + sel.disabled;
      if (t === shown) return;
      shown = t;
      btn.innerHTML = `<span>${esc(sel.selectedOptions[0]?.textContent || '')}</span>${CHEV}`;
      btn.disabled = sel.disabled;
    };
    paint();
    sel.style.display = 'none';
    sel.after(wrap);
    wrap.append(btn, sel);
    sel.addEventListener('change', paint);
    sel.__bddPaint = paint;
    btn.onclick = e => {
      e.preventDefault();
      if (open?.btn === btn) return close();
      show({
        anchor: btn,
        sections: sectionsOf(sel),
        value: sel.value,
        onPick: v => {
          sel.value = v;
          paint();
          sel.dispatchEvent(new Event('change', { bubbles: true }));
        },
      });
    };
    btn.onkeydown = e => {
      if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
        e.preventDefault();
        btn.click();
      }
    };
  }
  function scan(root = document) {
    root.querySelectorAll('select').forEach(enhance);
    document.querySelectorAll('select[data-bdd]').forEach(s => s.__bddPaint?.());
  }
  setInterval(() => document.querySelectorAll('select[data-bdd]').forEach(s => s.__bddPaint?.()), 400);
  const st = document.createElement('style');
  st.textContent = css;
  document.head.appendChild(st);
  window.BrokDropdown = { show, close, scan };
  const go = () => {
    if (window.__bddManual) return;
    scan();
    let q = false;
    new MutationObserver(() => {
      if (!q) {
        q = true;
        requestAnimationFrame(() => {
          q = false;
          scan();
        });
      }
    }).observe(document.body, { childList: true, subtree: true });
  };
  document.readyState === 'loading' ? addEventListener('DOMContentLoaded', go) : go();
})();
