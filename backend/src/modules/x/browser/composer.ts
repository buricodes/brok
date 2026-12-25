import type { Tab } from '../../logins/index.ts';
import * as Page from '../page.ts';
import type { OriginalPost } from '../types.ts';
import { inPage, look, lookSafely, waitUntilLoaded, type View } from './looking.ts';
import { GONE, PostStopped } from './stops.ts';
import { waitFor } from './waiting.ts';

export interface Destination {
  to: OriginalPost | null;
  me: string;
}

export async function openComposer(tab: Tab, to: OriginalPost | null) {
  const isOpen = (view: View) => view.gone || view.textBoxes > 0;
  const view = await waitUntilLoaded(
    tab,
    next => next.gone || (next.me && (next.textBoxes > 0 || (to && next.path.includes(to.id)))),
  );
  if (isOpen(view)) return view;
  const later = await waitFor(
    async () => {
      const next = await lookSafely(tab);
      return isOpen(next) ? next : null;
    },
    { ms: 8000 },
  );
  return later || look(tab);
}

export async function checkPlace(tab: Tab, view: View, { to, me }: Destination) {
  if (to && view.gone) throw new PostStopped('gone', GONE);
  if (me && view.me.toLowerCase() !== me.toLowerCase())
    throw new PostStopped('who', `X is signed in as @${view.me} now, not @${me}.`, { me: view.me });
  if (to) {
    const writer = await inPage(tab, Page.writerOf, to.id);
    if (writer === null) throw new PostStopped('gone', GONE);
    if (writer.toLowerCase() !== to.handle.toLowerCase())
      throw new PostStopped('fail', 'That link belongs to somebody else’s post, so Brok did not reply.');
  }
  if (view.textBoxes) return;
  if (to) throw new PostStopped('closed', 'The writer of that post does not let you reply.');
  throw new PostStopped('fail', 'X did not show the text box.');
}
