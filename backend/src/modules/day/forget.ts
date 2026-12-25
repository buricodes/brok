import { deleteRows, memory, save } from './repository.ts';
import { forgetSegments } from './segments.ts';
import { today } from './time.ts';
import { startAgain } from './watchLive.ts';

export function forgetDay(day = today()) {
  deleteRows(day);
  const { summaries, seen } = memory();
  delete summaries[day];
  delete seen[day];
  forgetSegments(day);
  startAgain();
  save();
}
