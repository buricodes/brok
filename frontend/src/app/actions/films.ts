import { callBrok } from '@/lib/api.ts';
import { doneSchema } from '@/lib/saving.ts';
import type { ChatRow } from '@shared/chat.ts';
import type { Bot } from '@shared/window.ts';
import { noteProblem } from '../state/note.ts';
import { team } from '../state/team.ts';
import { openedBot } from './chat.ts';

const CHOICES = [
  { how: 'auto', words: 'when there is something to see' },
  { how: 'ask', words: 'only when I ask' },
  { how: 'never', words: 'never' },
];
const FIRST = { how: 'auto', words: 'when there is something to see' };
const placeOf = (bot: Bot) => CHOICES.findIndex(({ how }) => how === bot.films);

export function filmChoiceOf(bot: Bot | undefined, rows: ChatRow[]) {
  if (!bot || bot.room || !rows.some(({ b }) => b.message?.film)) return '';
  return (CHOICES[placeOf(bot)] ?? FIRST).words;
}

export async function changeFilms() {
  const bot = openedBot();
  if (!bot) return;
  const { how } = CHOICES[(Math.max(0, placeOf(bot)) + 1) % CHOICES.length] ?? FIRST;
  team.changeBot(bot.id, { films: how });
  try {
    await callBrok('film-how', { agentId: bot.id, how }, doneSchema);
  } catch (problem) {
    team.changeBot(bot.id, { films: bot.films });
    noteProblem(problem);
  }
}
