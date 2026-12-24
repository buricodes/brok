async function interview() {
  closeModal();
  if (view !== 'chat' || cur !== S.main) await openAgent(S.main);
  $('input').value = INTERVIEW;
  grow();
  if (await send()) api('welcome-met').catch(() => {});
}
function facePicker(sel) {
  return `<div class="shapes">${SHAPES.map(k => `<button type="button" class="sh-opt${sel.shape === k ? ' on' : ''}" data-shape="${k}" aria-label="${k}" aria-pressed="${sel.shape === k}">${blob({ id: 'pick', shape: k, color: sel.color }, 'p' + faceN++)}</button>`).join('')}</div>
    <div class="colors">${Object.entries(COLORS)
      .map(
        ([k, v]) =>
          `<button type="button" class="co-opt${sel.color === k ? ' on' : ''}" data-pick-color="${k}" aria-pressed="${sel.color === k}" style="background:${v}" title="${k}"></button>`,
      )
      .join('')}</div>`;
}
function newBot() {
  const colors = Object.keys(COLORS).filter(c => !['white', 'gray'].includes(c));
  const sel = {
    shape: SHAPES[Math.floor(Math.random() * SHAPES.length)],
    color: colors[Math.floor(Math.random() * colors.length)],
    name: '',
  };
  const m =
    modal(`<form class="card newbot"><div class="nb-head"><b>Create New Bot</b><button type="button" class="round" data-act="close" title="Close"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
    <div class="nb-body"><div class="nb-preview" id="nbPreview"></div><input class="nb-name" name="name" placeholder="Name your Bot" autocomplete="off" maxlength="40"><div id="nbPick"></div></div>
    <div class="nb-foot"><button type="button" class="nb-link" data-act="ready-bots">Ready made Bots</button><button type="button" class="nb-link" data-act="new-room">New group room</button><span style="flex:1"></span><button class="btn" type="button" data-act="close">Cancel</button><button class="btn pri" type="submit" id="nbCreate" disabled>Create</button></div></form>`);
  const draw = () => {
    $('nbPreview').innerHTML =
      `<div class="face" data-fk="newbot" style="width:110px;height:110px">${blob({ id: 'newbot', shape: sel.shape, color: sel.color }, 'nb' + faceN++)}</div>`;
    $('nbPick').innerHTML = facePicker(sel);
  };
  draw();
  const name = m.querySelector('.nb-name');
  name.focus();
  name.oninput = () => {
    $('nbCreate').disabled = !name.value.trim();
  };
  m.querySelector('#nbPick').onclick = e => {
    const b = e.target.closest('[data-shape],[data-pick-color]');
    if (!b) return;
    if (b.dataset.shape) sel.shape = b.dataset.shape;
    else sel.color = b.dataset.pickColor;
    draw();
  };
  m.querySelector('form').onsubmit = async e => {
    e.preventDefault();
    if (!name.value.trim()) return;
    $('nbCreate').disabled = true;
    try {
      const r = await api('bot-create', { name: name.value.trim(), color: sel.color, shape: sel.shape });
      closeModal();
      await refresh();
      openAgent(r.agent.id);
    } catch (er) {
      toast(er.message);
      $('nbCreate').disabled = false;
    }
  };
}
function editLook(a) {
  const others = S.agents
    .filter(b => !b.room && !b.avatarUrl && b.id !== a.id)
    .map(b => ({ name: b.name, ...BrokFaces.lookOf(b, S.main) }));
  const sel = BrokFaces.lookOf(a, S.main);
  const names = list =>
    list.length < 3 ? list.join(' and ') : `${list.slice(0, 2).join(', ')} and ${list.length - 2} more`;
  const note = () => {
    const same = others.filter(o => o.color === sel.color && o.shape === sel.shape).map(o => o.name);
    const tint = others.filter(o => o.color === sel.color).map(o => o.name);
    return same.length
      ? `${names(same)} ${same.length > 1 ? 'look' : 'looks'} exactly like this`
      : tint.length
        ? `${names(tint)} ${tint.length > 1 ? 'have' : 'has'} this colour too`
        : 'Nobody else has this colour';
  };
  const m =
    modal(`<form class="card newbot"><div class="nb-head"><b>Change how ${esc(a.name)} looks</b><button type="button" class="round" data-act="close" aria-label="Close"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><path d="M6 6l12 12M18 6 6 18"/></svg></button></div>
    <div class="nb-body"><div class="nb-preview"><div class="face" data-fk="look" style="width:110px;height:110px"></div></div><input class="nb-name" aria-label="Name" autocomplete="off" maxlength="40" value="${esc(a.name)}"><div class="nb-pick"></div><p class="nb-note" aria-live="polite"></p></div>
    <div class="nb-foot"><button type="button" class="nb-link nb-dice">Surprise me</button><span style="flex:1"></span><button class="btn" type="button" data-act="close">Cancel</button><button class="btn pri" type="submit">Save</button></div></form>`);
  const q = s => m.querySelector(s);
  const name = q('.nb-name');
  const save = q('[type=submit]');
  const prev = q('.nb-preview .face');
  const draw = pop => {
    prev.innerHTML = blob({ id: 'look', ...sel });
    Kit.paint(q('.nb-pick'), facePicker(sel));
    q('.nb-note').textContent = note();
    if (pop && !Kit.calm())
      prev.animate(
        [
          { transform: 'scale(.86) rotate(-8deg)' },
          { transform: 'scale(1.08) rotate(4deg)', offset: 0.45 },
          { transform: 'none' },
        ],
        { duration: 380, easing: EASE },
      );
  };
  draw();
  name.oninput = () => {
    save.disabled = !name.value.trim();
  };
  q('.nb-pick').onclick = e => {
    const b = e.target.closest('[data-shape],[data-pick-color]');
    if (!b) return;
    if (b.dataset.shape) sel.shape = b.dataset.shape;
    else sel.color = b.dataset.pickColor;
    draw(true);
  };
  q('.nb-dice').onclick = () => {
    const free = (all, key) => {
      const left = all.filter(v => v !== sel[key] && !others.some(o => o[key] === v));
      return left.length ? left : all.filter(v => v !== sel[key]);
    };
    const any = list => list[Math.floor(Math.random() * list.length)];
    Object.assign(sel, { shape: any(free(SHAPES, 'shape')), color: any(free(Object.keys(COLORS), 'color')) });
    draw(true);
  };
  q('form').onsubmit = async e => {
    e.preventDefault();
    if (!name.value.trim() || save.disabled) return;
    save.disabled = true;
    try {
      await api('bot-update', { id: a.id, name: name.value.trim(), ...sel });
      closeModal();
      await refresh();
      if (sideMode === 'info' && cur === a.id) openSide('info');
      toast(`${name.value.trim()} has a new look`);
    } catch (er) {
      toast(er.message);
      save.disabled = false;
    }
  };
}
function newRoom() {
  const bots = S.agents.filter(a => !a.room);
  const m =
    modal(`<form class="card"><h4>New group room</h4><p>A group chat where several Bots work on something together. Only the Bots a message fits will answer.</p>
    <label>Name</label><input type="text" name="name" placeholder="Launch team" required>
    <label>Members</label>${bots.map(b => `<label style="display:flex;gap:10px;align-items:center;color:var(--text);font-size:14px;margin:6px 0"><input type="checkbox" name="m" value="${b.id}">${face(b, 's24')}${esc(b.name)}</label>`).join('')}
    <div class="acts" style="margin-top:16px"><button class="btn pri" type="submit">Create</button><button class="btn" type="button" data-act="close">Cancel</button></div></form>`);
  m.querySelector('form').onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(e.target);
    try {
      const r = await api('room-create', { name: fd.get('name'), members: fd.getAll('m') });
      closeModal();
      await refresh();
      openAgent(r.agent.id);
    } catch (er) {
      toast(er.message);
    }
  };
}
