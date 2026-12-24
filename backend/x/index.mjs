import { restoreCards } from './cards.mjs';
import { startClock } from './schedule.mjs';

export { OPS } from './actions.mjs';
export { TOOLS } from './tool.mjs';
export { setTell } from './cards.mjs';

restoreCards();
startClock();
