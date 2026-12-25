import { prefersLessMotion } from '@/lib/prefersLessMotion.ts';
import type { Desk } from '../desk/Desk.ts';
import { crewOf } from './crew.ts';

const FIRST_MS = 3400;
const NEXT_MS = 2300;

export function showBot(desk: Desk, bot: string) {
  desk.change({ bot, greetings: desk.now.greetings + 1 });
}

export function greetInTurn(desk: Desk) {
  desk.hold({ hasChosenBot: false });
  if (prefersLessMotion()) return;
  crewOf(desk.outside)
    .slice(1)
    .forEach(({ id }, place) =>
      desk.later(FIRST_MS + place * NEXT_MS, () => {
        if (!desk.now.hasChosenBot && desk.isAt('team')) showBot(desk, id);
      }),
    );
}
