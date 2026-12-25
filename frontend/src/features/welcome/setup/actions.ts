import { welcomeSchema, type ItemId } from '@shared/welcome.ts';
import { callBrok } from '@/lib/api.ts';
import { doneSchema, wordsOf } from '@/lib/saving.ts';
import type { Desk } from '../desk/Desk.ts';
import { goTo } from '../desk/moves.ts';
import { firstUnready, isReady, itemsOf } from '../desk/state.ts';
import { watchSetup } from './watchSetup.ts';

const COPIED_MS = 1600;
const NOT_YET = 'Not there yet. Finish the steps above, then check again.';

export function choose(desk: Desk, item: ItemId) {
  const isMove = desk.now.item !== item;
  desk.change({
    item,
    isAuto: true,
    warning: '',
    isCopied: false,
    isTyping: false,
    scenes: desk.now.scenes + (isMove ? 1 : 0),
    visits: desk.now.visits + 1,
  });
}

export function openItem(desk: Desk, item: ItemId) {
  desk.hold({ isSettingUpAll: false });
  choose(desk, item);
  watchSetup(desk);
}

export async function attempt(desk: Desk, work: () => Promise<unknown>) {
  if (desk.now.isBusy) return false;
  desk.change({ isBusy: true, warning: '' });
  let isDone = true;
  try {
    await work();
  } catch (problem) {
    isDone = false;
    desk.hold({ warning: wordsOf(problem) });
  }
  desk.hold({ isBusy: false });
  void lookAfter(desk);
  return isDone;
}

async function lookAfter(desk: Desk) {
  await desk.look();
  const { returnsTo, item } = desk.now;
  if (desk.isOpen && returnsTo && isReady(desk.now, item)) void goTo(desk, returnsTo);
  desk.draw();
  watchSetup(desk);
}

export function run(desk: Desk) {
  const { item, brain, provider } = desk.now;
  return attempt(desk, () => callBrok('welcome-run', { item, brain, provider }, doneSchema));
}

export function stopJob(desk: Desk) {
  desk.hold({ isSettingUpAll: false });
  return attempt(desk, () => callBrok('welcome-stop', { item: desk.now.item }, doneSchema));
}

export function answerJob(desk: Desk, value: string) {
  return attempt(desk, () => callBrok('welcome-answer', { item: desk.now.item, value }, doneSchema));
}

export function saveByHand(desk: Desk, value: string, address: string | undefined) {
  const { item, brain, provider } = desk.now;
  return attempt(desk, () => callBrok('welcome-save', { item, brain, provider, value, address }, doneSchema));
}

export function checkByHand(desk: Desk) {
  const { item, brain } = desk.now;
  return attempt(desk, async () => {
    const answer = await callBrok('welcome-check', { item, brain }, welcomeSchema);
    if (!answer.items[item]?.ready) throw new Error(NOT_YET);
  });
}

export async function chooseBrain(desk: Desk, brain: string) {
  desk.change({ brain, warning: '' });
  await desk.look();
  watchSetup(desk);
}

export function doByHand(desk: Desk) {
  desk.change({ isSettingUpAll: false, isAuto: false, warning: '' });
}

export function copyCommand(desk: Desk) {
  const command = desk.now.welcome.items[desk.now.item]?.cmd ?? '';
  navigator.clipboard?.writeText(command).catch(() => undefined);
  desk.change({ isCopied: true });
  desk.later(COPIED_MS, () => desk.change({ isCopied: false }));
}

export function setUpNext(desk: Desk) {
  const items = itemsOf(desk.now);
  const next = items
    .slice(items.indexOf(desk.now.item) + 1)
    .find(id => !isReady(desk.now, id) && !desk.now.later[id]);
  if (!next) return desk.change({ isSettingUpAll: false });
  choose(desk, next);
  if (next === 'notes') return watchSetup(desk);
  if (desk.now.welcome.items[next]?.none) return desk.change({ isAuto: false });
  void run(desk);
}

export function setUpEverything(desk: Desk) {
  const first = firstUnready(desk.now);
  if (!first) return void goTo(desk, 'tour');
  desk.hold({ later: {}, isSettingUpAll: true });
  choose(desk, first);
  if (desk.now.welcome.items[first]?.job || first === 'notes') return watchSetup(desk);
  void run(desk);
}

export function notNow(desk: Desk) {
  const { item, later, returnsTo, isSettingUpAll } = desk.now;
  desk.hold({ later: { ...later, [item]: true } });
  if (returnsTo) return void goTo(desk, returnsTo);
  if (isSettingUpAll) return setUpNext(desk);
  const items = itemsOf(desk.now);
  const next = items[items.indexOf(item) + 1];
  if (next) choose(desk, next);
  else desk.draw();
}
