addEventListener('message', e => {
  if (e.origin !== location.origin || !e.data?.brok) return;
  if (e.data.brok === 'open-agent' && byId(e.data.id)) openAgent(e.data.id);
});

document.addEventListener('click', async e => {
  const t = e.target.closest(
    '[data-trouble],[data-tab],[data-agent],[data-act],[data-side],[data-page],[data-set],[data-sug],[data-quote],[data-find],[data-unchip],[data-tools] .sum,[data-tool] .n,[data-routine],[data-routine-run],[data-color],[data-model],[data-open-agent],#identBtn,.copy,.path,img.img',
  );
  if (!e.target.closest('#menu, #identBtn, #modelBtn, #attach')) closeMenu();
  if (!t) {
    if (e.target.id === 'modal') closeModal();
    return;
  }
  if (t.closest('#menu')) closeMenu();
  const row = t.closest('[data-row]')?.dataset.row;
  try {
    if (t.id === 'identBtn') return $('menu').classList.contains('show') ? closeMenu() : identMenu(t);
    if (t.matches('img.img')) {
      return look(t.src, 'image', t.alt);
    }
    if (t.matches('.copy')) {
      navigator.clipboard.writeText(t.parentElement.querySelector('code').innerText);
      t.textContent = 'Copied';
      return;
    }
    if (t.matches('.path')) {
      try {
        await api('reveal', { path: t.dataset.path, agentId: cur, open: !(e.metaKey || e.ctrlKey) });
      } catch (er) {
        toast(er.message);
      }
      return;
    }
    if (t.dataset.agent) return openAgent(t.dataset.agent);
    if (t.dataset.openAgent) return openAgent(t.dataset.openAgent);
    if (t.dataset.sug === INTERVIEW_SUG) return interview();
    if (t.dataset.sug) {
      $('input').value = t.dataset.sug;
      grow();
      return send();
    }
    if (t.dataset.unchip) {
      return removeChip(+t.dataset.unchip);
    }
    if (t.dataset.tab) return openSide(t.dataset.tab);
    if (t.dataset.side) {
      if (view !== 'chat') await openAgent(cur || S.main);
      return sideMode === t.dataset.side ? closeSide() : openSide(t.dataset.side);
    }
    if (t.dataset.page) return openPage(t.dataset.page, { agentId: t.dataset.for });
    if (t.dataset.read) return readAloud(t.dataset.read);
    if (t.dataset.quote) return quoteMsg(t.dataset.quote);
    if (t.dataset.find)
      return t.dataset.find === 'close' ? closeFind() : findStep(t.dataset.find === 'prev' ? -1 : 1);
    if (t.dataset.set) return openSettings(t.dataset.set);
    if (t.dataset.trouble) return troubleAct(t);
    if (t.dataset.model !== undefined) {
      model = await api('model', { agentId: cur, model: t.dataset.model });
      renderComposer();
      closeMenu();
      toast(`${byId(cur).name} now thinks with ${model.brain.name}`);
      return;
    }
    if (t.matches('[data-tools] .sum, [data-tools] .sum *')) {
      const box = t.closest('[data-tools]');
      const id = box.dataset.tools;
      openTools.has(id) ? openTools.delete(id) : openTools.add(id);
      box.classList.toggle('open');
      if (box.classList.contains('work')) renderChat();
      return;
    }
    if (t.matches('[data-tool] .n')) {
      const id = t.parentElement.dataset.tool;
      shownTool.has(id) ? shownTool.delete(id) : shownTool.add(id);
      t.parentElement.classList.toggle('show');
      if (t.closest('.work')) renderChat();
      return;
    }
    if (t.dataset.routine) {
      await api('routine-toggle', { id: t.dataset.routine, on: t.dataset.on !== '1' });
      return openPage('routines');
    }
    if (t.dataset.routineRun) {
      await api('routine-run', { id: t.dataset.routineRun });
      toast('Started');
      return;
    }
    const act = t.dataset.act;
    if (act === 'hidden') {
      hidOpen = !hidOpen;
      return renderList();
    }
    if (act === 'unhide') return hideBot(byId(t.dataset.id), false);
    if (act === 'skill-see') return BrokSkill.open({ agentId: cur, id: t.dataset.skill });
    if (act === 'fresh-box') return BrokFresh.open(cur);
    if (act === 'close') return closeModal();
    if (act === 'add-files') {
      closeMenu();
      return $('file').click();
    }
    if (act === 'add-folder') return pickFolders();
    if (act === 'bg-add') return bgAdd({ text: $('bgText').value });
    if (act === 'bg-file') return bgFile();
    if (act === 'bg-remove') {
      await api('background-remove', { agentId: cur, id: t.dataset.bg }).catch(e => toast(e.message));
      return drawBackground(byId(cur));
    }
    if (act === 'point-at') return pointAt();
    if (act === 'finish-setup') {
      closeMenu();
      return BrokWelcome.open({ item: setupLeft[0] });
    }
    if (act === 'interview') return interview();
    if (act === 'grab-area') {
      closeMenu();
      try {
        const g = await api('grab', {});
        if (g.error) return toast(g.error);
        if (g.path) {
          pending.push({ path: g.path, name: 'Part of the screen' });
          drawChips();
          renderComposer();
          $('input').focus();
        }
      } catch (er) {
        toast(er.message);
      }
      return;
    }
    if (act === 'update') {
      return updateDialog();
    }
    if (act === 'mobile') {
      closeMenu();
      return toast('Brok for your phone is coming soon');
    }
    if (act === 'older') return older();
    if (act === 'stop-step') {
      t.disabled = true;
      const r = await api('stop-step', { agentId: cur }).catch(e => ({ error: e.message }));
      if (r.error) {
        t.disabled = false;
        toast(r.error);
      }
      return;
    }
    if (act === 'stop-job') {
      await api('interrupt', { agentId: cur }).catch(e => toast(e.message));
      return;
    }
    if (act === 'stall-ask') {
      $('input').value = "What's happening right now?";
      grow();
      return send();
    }
    if (act === 'new-room') return newRoom();
    if (act === 'ready-bots') {
      closeModal();
      return openPage('ready');
    }
    if (act === 'share-bot') return openPage('share', { id: cur });
    if (act === 'computer' || act === 'takeover') return openTakeover(cur);
    if (act === 'takeover-end') return endTakeover();
    if (act === 'takeover-stop') {
      await api('interrupt', { agentId: TO.id });
      return;
    }
    if (act === 'fresh') {
      if (
        confirm(
          'Start a new conversation? The Bot keeps its personality, habits, memories and skills, but this chat is cleared.',
        )
      ) {
        await api('fresh', { agentId: cur });
        openAgent(cur);
      }
      return;
    }
    if (act === 'approve') {
      t.disabled = true;
      try {
        await api('approve', {
          requestId: t.dataset.req,
          also: (t.dataset.also || '').split(' ').filter(Boolean),
          resolution: +t.dataset.res,
        });
      } catch (e) {
        t.disabled = false;
        throw e;
      }
      return;
    }
    if (act === 'answer') {
      await api('widget', { agentId: cur, entryId: row, value: t.dataset.val });
      return;
    }
    if (act === 'pick') {
      const s = (picked[row] ||= []);
      const v = t.dataset.val;
      s.includes(v) ? s.splice(s.indexOf(v), 1) : s.push(v);
      t.classList.toggle('picked');
      return;
    }
    if (act === 'answer-multi') {
      const v = (picked[row] || []).join(', ');
      if (!v) return toast('Pick at least one');
      await api('widget', { agentId: cur, entryId: row, value: v });
      return;
    }
    if (act === 'widget-dismiss') {
      await api('widget-dismiss', { agentId: cur, entryId: row });
      return;
    }
    if (act === 'form-dismiss') {
      await api('form-dismiss', { agentId: cur, entryId: t.closest('form').dataset.form });
      return;
    }
    if (act === 'draft-send') {
      const body = t.closest('.card').querySelector('[data-draft]').value;
      await api('draft-send', { agentId: cur, entryId: row, imessage: { body } });
      return;
    }
    if (act === 'draft-discard') {
      await api('draft-discard', { agentId: cur, entryId: row });
      return;
    }
    if (act === 'handoff') {
      await api('handoff-end', { agentId: cur, requestId: t.dataset.req, dismiss: !!t.dataset.dismiss });
      if (sideMode === 'computer') closeSide();
      return;
    }
    if (act === 'save-bot') {
      await api('bot-update', {
        id: cur,
        name: $('eName').value.trim(),
        purpose: $('ePurpose').value.trim(),
        description: $('eDesc')?.value,
        color: aboutSel?.color,
        shape: aboutSel?.shape,
      });
      toast('Saved');
      await refresh();
      return;
    }
    if (act === 'delete-bot') {
      const a = byId(cur);
      if (!confirm(`Delete ${a.name}? Its chat and settings go too.`)) return;
      await api('bot-delete', { id: cur });
      closeSide();
      await refresh();
      return openAgent(S.main);
    }
  } catch (er) {
    toast(er.message);
  }
});

document.addEventListener('submit', async e => {
  const f = e.target;
  if (!f.dataset.form && !f.dataset.secret) return;
  e.preventDefault();
  try {
    if (f.dataset.form) {
      const values = {};
      for (const el of f.elements)
        if (el.name) values[el.name] = el.type === 'checkbox' ? (el.checked ? 'true' : '') : el.value;
      const miss = [...f.elements].find(
        el => el.name && el.previousElementSibling?.textContent.endsWith('*') && !values[el.name],
      );
      if (miss) {
        miss.focus();
        return toast('Fill in the required fields');
      }
      await api('form', { agentId: cur, entryId: f.dataset.form, values });
    }
    if (f.dataset.secret) {
      const v = f.elements.v.value;
      if (!v) return;
      await api('secret', { entryId: f.dataset.secret, value: v });
    }
  } catch (er) {
    toast(er.message);
  }
});
