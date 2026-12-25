import fs from 'node:fs';
import path from 'node:path';
import * as Box from '../../computers/index.ts';
import type { Tab } from '../../logins/index.ts';
import { IS_TEST } from '../links.ts';
import * as Page from '../page.ts';
import { inPage, lookSafely } from './looking.ts';
import { PostStopped } from './stops.ts';
import { waitFor } from './waiting.ts';

export async function clipInBox(agentId: string, clip: string, index: number) {
  if (IS_TEST) return clip;
  const inLibrary = path.relative(Box.LIBRARY, clip);
  if (!inLibrary.startsWith('..') && !path.isAbsolute(inLibrary)) return `/home/box/library/${inLibrary}`;
  const extension = path
    .extname(clip)
    .toLowerCase()
    .replace(/[^.\w]/g, '');
  const target = `/tmp/brok-post-${index}${extension}`;
  const copied = (await Box.exec(agentId, ['bash', '-c', `cat > ${target}`], {
    input: fs.readFileSync(clip),
    ms: 120_000,
  } as { ms: number })) as { ok: boolean };
  if (!copied.ok) throw new PostStopped('fail', 'The clip could not be copied to the Bot’s computer.');
  return target;
}

export async function attach(tab: Tab, index: number, file: string) {
  await tab.send('DOM.enable');
  const frame = await tab.frame();
  const { executionContextId } = (await tab.send('Page.createIsolatedWorld', {
    frameId: frame.id,
    worldName: 'brokfile',
  })) as { executionContextId: number };
  const { result } = (await tab.send('Runtime.evaluate', {
    contextId: executionContextId,
    expression: `(${Page.findFileInput})(${Number(index)})`,
  })) as { result?: { objectId?: string } };
  if (!result?.objectId) throw new PostStopped('fail', 'X did not show where to add the clip.');

  const before = await inPage(tab, Page.countAttachments);
  await tab.send('DOM.setFileInputFiles', { files: [file], objectId: result.objectId });
  const loaded = await waitFor(
    async () => {
      const { notice } = await lookSafely(tab);
      if (/not supported|too (long|large|big)|failed/i.test(notice))
        throw new PostStopped('fail', `X refused the clip: ${notice}`);
      return (await inPage(tab, Page.countAttachments)) > before;
    },
    { ms: 90_000 },
  );
  if (!loaded) throw new PostStopped('fail', 'The clip did not load on X.');
}
