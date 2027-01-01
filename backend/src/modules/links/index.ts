import { removeOldFiles } from './repository.ts';

export { TOOLS } from './tools.ts';
export { OPS } from './actions.ts';
export { previewOf } from './preview.ts';
export { pullLink, type PullLink } from './pullRequest.ts';
export { serve, serveOutside } from './routes.ts';

const FIRST_CLEANUP_MS = 60_000;
const CLEANUP_MS = 864e5;

setTimeout(removeOldFiles, FIRST_CLEANUP_MS).unref();
setInterval(removeOldFiles, CLEANUP_MS).unref();
