function copyCode(button) {
  navigator.clipboard.writeText(button.parentElement.querySelector('code').innerText);
  button.textContent = 'Copied';
}
const flip = (set, id) => (set.has(id) ? set.delete(id) : set.add(id));
function toggleSteps(line) {
  const box = line.closest('[data-tools]');
  flip(openTools, box.dataset.tools);
  box.classList.toggle('open');
  if (box.classList.contains('work')) renderChat();
}
function toggleStep(line) {
  const step = line.parentElement;
  flip(shownTool, step.dataset.tool);
  step.classList.toggle('show');
  if (line.closest('.work')) renderChat();
}
async function toggleSide(tab) {
  if (view !== 'chat') await openAgent(cur || S.main);
  return sideMode === tab ? closeSide() : openSide(tab);
}
function moveFind(where) {
  if (where === 'close') return closeFind();
  return findStep(where === 'prev' ? -1 : 1);
}
async function chooseModel(name) {
  model = await api('model', { agentId: cur, model: name });
  renderComposer();
  closeMenu();
  toast(`${byId(cur).name} now thinks with ${model.brain.name}`);
}
async function toggleRoutine({ routine, on }) {
  await api('routine-toggle', { id: routine, on: on !== '1' });
  return openPage('routines');
}
async function runRoutine(id) {
  await api('routine-run', { id });
  toast('Started');
}

// The first line that fits the pressed element wins.
const PRESSES = [
  ['#identBtn', el => ($('menu').classList.contains('show') ? closeMenu() : identMenu(el))],
  ['img.img', el => look(el.src, 'image', el.alt)],
  ['.copy', copyCode],
  [
    '.path',
    (el, event) =>
      api('reveal', { path: el.dataset.path, agentId: cur, open: !(event.metaKey || event.ctrlKey) }),
  ],
  ['[data-agent]', el => openAgent(el.dataset.agent)],
  ['[data-open-agent]', el => openAgent(el.dataset.openAgent)],
  ['[data-sug]', el => (el.dataset.sug === INTERVIEW_SUG ? interview() : sayNow(el.dataset.sug))],
  ['[data-unchip]', el => removeChip(Number(el.dataset.unchip))],
  ['[data-tab]', el => openSide(el.dataset.tab)],
  ['[data-side]', el => toggleSide(el.dataset.side)],
  ['[data-page]', el => openPage(el.dataset.page, { agentId: el.dataset.for })],
  ['[data-read]', el => readAloud(el.dataset.read)],
  ['[data-quote]', el => quoteMsg(el.dataset.quote)],
  ['[data-find]', el => moveFind(el.dataset.find)],
  ['[data-set]', el => openSettings(el.dataset.set)],
  ['[data-trouble]', el => troubleAct(el)],
  ['[data-model]', el => chooseModel(el.dataset.model)],
  ['[data-tools] .sum', toggleSteps],
  ['[data-tool] .n', toggleStep],
  ['[data-routine]', el => toggleRoutine(el.dataset)],
  ['[data-routine-run]', el => runRoutine(el.dataset.routineRun)],
  ['[data-act]', el => BUTTON_ACTIONS[el.dataset.act]?.(el)],
];
const PRESSABLE = PRESSES.map(([selector]) => selector).join(',');

document.addEventListener('click', async event => {
  const pressed = event.target.closest(PRESSABLE);
  if (!event.target.closest('#menu, #identBtn, #modelBtn, #attach')) closeMenu();
  if (!pressed) {
    if (event.target.id === 'modal') closeModal();
    return;
  }
  if (pressed.closest('#menu')) closeMenu();
  const [, action] = PRESSES.find(([selector]) => pressed.matches(selector));
  try {
    await action(pressed, event);
  } catch (error) {
    toast(error.message);
  }
});

addEventListener('message', ({ origin, data }) => {
  if (origin === location.origin && data?.brok === 'open-agent' && byId(data.id)) openAgent(data.id);
});
