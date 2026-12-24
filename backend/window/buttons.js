const FRESH_QUESTION =
  'Start a new conversation? The Bot keeps its personality, habits, memories and skills, but this chat is cleared.';
const rowOf = button => button.closest('[data-row]')?.dataset.row;
const answerRow = (button, value) => api('widget', { agentId: cur, entryId: rowOf(button), value });
const inMenu =
  action =>
  (...given) => {
    closeMenu();
    return action(...given);
  };
async function whileDisabled(button, action) {
  button.disabled = true;
  try {
    await action();
  } catch (error) {
    button.disabled = false;
    throw error;
  }
}
function sayNow(text) {
  $('input').value = text;
  grow();
  return send();
}
async function grabArea() {
  const { path } = await api('grab', {});
  if (!path) return;
  pending.push({ path, name: 'Part of the screen' });
  drawChips();
  renderComposer();
  $('input').focus();
}
function pickAnswer(button) {
  const chosen = (picked[rowOf(button)] ||= []);
  const { val: value } = button.dataset;
  if (chosen.includes(value)) chosen.splice(chosen.indexOf(value), 1);
  else chosen.push(value);
  button.classList.toggle('picked');
}
function sendPicked(button) {
  const value = (picked[rowOf(button)] || []).join(', ');
  return value ? answerRow(button, value) : toast('Pick at least one');
}
async function removeBackground(button) {
  await api('background-remove', { agentId: cur, id: button.dataset.bg }).catch(error =>
    toast(error.message),
  );
  return drawBackground(byId(cur));
}
async function startFresh() {
  if (!confirm(FRESH_QUESTION)) return;
  await api('fresh', { agentId: cur });
  openAgent(cur);
}
async function endHandoff(button) {
  const { req: requestId, dismiss } = button.dataset;
  await api('handoff-end', { agentId: cur, requestId, dismiss: !!dismiss });
  if (sideMode === 'computer') closeSide();
}
async function saveBot() {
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
}
async function deleteBot() {
  if (!confirm(`Delete ${byId(cur).name}? Its chat and settings go too.`)) return;
  await api('bot-delete', { id: cur });
  closeSide();
  await refresh();
  openAgent(S.main);
}

const BUTTON_ACTIONS = {
  hidden: () => {
    hidOpen = !hidOpen;
    renderList();
  },
  unhide: button => hideBot(byId(button.dataset.id), false),
  'skill-see': button => BrokSkill.open({ agentId: cur, id: button.dataset.skill }),
  'fresh-box': () => BrokFresh.open(cur),
  close: () => closeModal(),
  'add-files': inMenu(() => $('file').click()),
  'add-folder': () => pickFolders(),
  'bg-add': () => bgAdd({ text: $('bgText').value }),
  'bg-file': () => bgFile(),
  'bg-remove': removeBackground,
  'point-at': () => pointAt(),
  'finish-setup': inMenu(() => BrokWelcome.open({ item: setupLeft[0] })),
  interview: () => interview(),
  'grab-area': inMenu(grabArea),
  update: () => updateDialog(),
  mobile: inMenu(() => toast('Brok for your phone is coming soon')),
  older: () => older(),
  'stop-step': button => whileDisabled(button, () => api('stop-step', { agentId: cur })),
  'stop-job': () => api('interrupt', { agentId: cur }),
  'stall-ask': () => sayNow("What's happening right now?"),
  'new-room': () => newRoom(),
  'ready-bots': () => {
    closeModal();
    return openPage('ready');
  },
  'share-bot': () => openPage('share', { id: cur }),
  computer: () => openTakeover(cur),
  takeover: () => openTakeover(cur),
  'takeover-end': () => endTakeover(),
  'takeover-stop': () => api('interrupt', { agentId: TO.id }),
  fresh: startFresh,
  approve: button =>
    whileDisabled(button, () =>
      api('approve', {
        requestId: button.dataset.req,
        also: (button.dataset.also || '').split(' ').filter(Boolean),
        resolution: Number(button.dataset.res),
      }),
    ),
  answer: button => answerRow(button, button.dataset.val),
  pick: pickAnswer,
  'answer-multi': sendPicked,
  'widget-dismiss': button => api('widget-dismiss', { agentId: cur, entryId: rowOf(button) }),
  'form-dismiss': button =>
    api('form-dismiss', { agentId: cur, entryId: button.closest('form').dataset.form }),
  'draft-send': button =>
    api('draft-send', {
      agentId: cur,
      entryId: rowOf(button),
      imessage: { body: button.closest('.card').querySelector('[data-draft]').value },
    }),
  'draft-discard': button => api('draft-discard', { agentId: cur, entryId: rowOf(button) }),
  handoff: endHandoff,
  'save-bot': saveBot,
  'delete-bot': deleteBot,
};
