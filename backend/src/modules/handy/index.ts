import { removeOldPieces } from './mapPieces.ts';

export { addToCalendar, callNumber, remindPlan, remindWeather } from './cardActions.ts';
export { findSpot } from './findSpot.ts';
export { findWalk } from './findWalk.ts';
export { clockIn, linkIn, short } from './given.ts';
export { mapPiece, serveMapPiece } from './mapPieces.ts';
export { TOOLS } from './tools.ts';

const FIRST_CLEANUP_MS = 90_000;
const CLEANUP_MS = 864e5;

setTimeout(removeOldPieces, FIRST_CLEANUP_MS).unref();
setInterval(removeOldPieces, CLEANUP_MS).unref();
