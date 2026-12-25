import { readApp } from './app.ts';
import { readEmails } from './emails.ts';
import { readPage } from './page.ts';
import type { Watch } from '../types.ts';

export { readInWindow } from './hiddenWindow.ts';
export { readQuickly } from './quick.ts';

export function read(watch: Watch) {
  if (watch.kind === 'email') return readEmails(watch);
  return watch.kind === 'app' ? readApp(watch) : readPage(watch);
}
