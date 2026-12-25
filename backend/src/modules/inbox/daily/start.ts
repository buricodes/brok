import * as Brief from './brief.ts';
import * as Ideas from './ideas.ts';
import { wasBriefedToday } from './repository.ts';

const BRIEF_HOUR = 8;
const EVERY_MS = 10 * 60_000;
const FIRST_AFTER_MS = 60_000;

function makeWhatIsDue() {
  if (new Date().getHours() >= BRIEF_HOUR && !wasBriefedToday()) Brief.make().catch(() => {});
  Promise.resolve()
    .then(Ideas.maybe)
    .catch(() => {});
}

export function start() {
  setInterval(makeWhatIsDue, EVERY_MS);
  setTimeout(makeWhatIsDue, FIRST_AFTER_MS);
}
