function popMenu(anchor, html, align = 'left') {
  const m = $('menu');
  m.innerHTML = html;
  m.classList.add('show');
  const r = anchor.getBoundingClientRect();
  const w = m.offsetWidth;
  const h = m.offsetHeight;
  let x = align === 'right' ? r.right - w : align === 'center' ? r.left + r.width / 2 - w / 2 : r.left;
  let y = r.bottom + 6;
  if (y + h > innerHeight - 8) y = r.top - h - 6;
  m.style.transformOrigin = `${{ left: '14px', center: '50%', right: 'calc(100% - 14px)' }[align]} ${y < r.top ? '100%' : '0'}`;
  m.style.left = Math.max(8, Math.min(innerWidth - w - 8, x)) + 'px';
  m.style.top = Math.max(8, y) + 'px';
}
const closeMenu = () => $('menu').classList.remove('show');
function identMenu(anchor) {
  const a = byId(cur);
  popMenu(
    anchor,
    `${a.room ? '' : `<button data-side="computer">${ICON.screen}Open computer</button>`}<button data-page="tasks">${ICON.tasks}Tasks</button>${a.room ? '' : `<button data-page="routines" data-for="${a.id}">${ICON.clock}Routines</button>`}<button data-side="info">${ICON.info}About ${esc(a.name)}</button><hr><button data-act="fresh">${ICON.fresh}New conversation</button>`,
    'center',
  );
}
const MODEL_HINT = { opus: 'smartest', sonnet: 'balanced', haiku: 'fastest, lightest' };
function modelMenu(anchor) {
  if (!model?.brain) return;
  const opts = Object.entries(model.names)
    .map(
      ([v, name]) =>
        `<button data-model="${v}" class="${model.quick === v ? 'on' : ''}">${esc(name)}<span class="hint">${MODEL_HINT[v]}</span></button>`,
    )
    .join('');
  const other = model.quick
    ? ''
    : `<button class="on" data-set="models">${esc(model.brain.name)}<span class="hint">${esc(model.brain.where)}</span></button>`;
  popMenu(
    anchor,
    `<div class="lbl">Model for ${esc(byId(cur).name)}</div>${other}${opts}<hr><button data-set="models">More models…</button>`,
    'right',
  );
}
async function modelChanged() {
  model = await api('model', { agentId: cur }).catch(() => model);
  renderComposer();
}
