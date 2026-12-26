import { restoreCards } from './cards.ts';
import { restoreMessages } from './messages/card.ts';
import { startClock } from './schedule/index.ts';

export { OPS } from './actions.ts';
export { TOOLS } from './tool.ts';
export { setTell } from './cards.ts';

restoreCards();
restoreMessages();
startClock();
