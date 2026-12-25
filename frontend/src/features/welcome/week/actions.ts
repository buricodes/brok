import { keptBotsSchema, suggestedBotsSchema, type SuggestedBot } from '@shared/helpers.ts';
import { callBrok } from '@/lib/api.ts';
import { wordsOf } from '@/lib/saving.ts';
import type { Desk } from '../desk/Desk.ts';
import { goTo } from '../desk/moves.ts';
import { isReady } from '../desk/state.ts';
import { chosenTopics, hitsIn, isEnoughText } from './words.ts';

export const LONGEST_TEXT = 600;
const NOBODY = 'I have no Bot for that yet. Start with me, and we make one together.';

export function type(desk: Desk, text: string) {
  const { week, topics } = desk.now;
  const still = hitsIn(text, topics).map(hit => hit.topic.id);
  desk.changeWeek({ text, note: '', off: week.off.filter(id => still.includes(id)) });
}

export function toggleTopic(desk: Desk, id: string) {
  const { picked, off } = desk.now.week;
  const isOn = chosenTopics(desk.now).some(topic => topic.id === id);
  const without = (list: string[]) => list.filter(other => other !== id);
  desk.changeWeek({
    note: '',
    picked: isOn ? without(picked) : [...picked, id],
    off: isOn ? [...off, id] : without(off),
  });
}

async function keepBots(desk: Desk, ids: string[]) {
  const { offered = [] } = desk.now.week;
  desk.changeWeek({ isAdding: true });
  try {
    const { added } = await callBrok('helpers-keep', { ids, offered }, keptBotsSchema);
    desk.changeWeek({ added: added.map(bot => bot.id) });
    await desk.outside.onTeamChanged();
  } catch (problem) {
    desk.outside.onSaid(wordsOf(problem));
    return desk.now.screen || 'week';
  } finally {
    desk.changeWeek({ isAdding: false });
  }
  return 'setup';
}

export async function addBots(desk: Desk) {
  const { isAdding, list, on } = desk.now.week;
  if (isAdding || !list) return;
  const ids = list.filter(bot => on[bot.id]).map(bot => bot.id);
  await goTo(desk, await keepBots(desk, ids));
}

function showFound(desk: Desk, asked: string, bots: SuggestedBot[]) {
  const { offered = [] } = desk.now.week;
  const ids = bots.map(bot => bot.id);
  desk.changeWeek({
    isBusy: false,
    asked,
    list: bots,
    on: Object.fromEntries(ids.map(id => [id, true])),
    open: ids[0] ?? '',
    offered: [...new Set([...offered, ...ids])],
  });
  desk.enter();
}

const askForBots = (input: object) =>
  callBrok('helpers-suggest', input, suggestedBotsSchema).catch((problem: unknown) => ({
    bots: [],
    ask: wordsOf(problem),
  }));

export async function findBots(desk: Desk) {
  const { text, off, asked: lastAsked, list } = desk.now.week;
  const picked = chosenTopics(desk.now).map(topic => topic.id);
  const think = isReady(desk.now, 'brain') && isEnoughText(text);
  desk.recorder?.cancel();
  if (!picked.length && !think) return goTo(desk, await keepBots(desk, []));
  const asked = JSON.stringify([text.trim(), picked]);
  if (lastAsked === asked && list?.length) return goTo(desk, 'helpers');
  desk.changeWeek({ isBusy: true, note: '', list: [], asked: '' });
  void goTo(desk, 'helpers');
  const answer = await askForBots({ text, picked, off, think });
  if (!desk.isAt('helpers')) return desk.changeWeek({ isBusy: false, list: list ?? [] });
  if (answer.bots.length) return showFound(desk, asked, answer.bots);
  desk.changeWeek({ isBusy: false, list: null, note: answer.ask || NOBODY });
  return goTo(desk, 'week');
}
