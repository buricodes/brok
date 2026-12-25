import { askMacLater } from '../native/index.ts';
import type { UnderPointer } from '../native/types.ts';
import { takeWindow } from './pictures.ts';
import type { FrontApp, MenuJob, SentItem } from './types.ts';
import type { createUnder } from './under.ts';

const FINDER = 'com.apple.finder';

async function finderFiles({ file }: UnderPointer, app: FrontApp) {
  const { files } = await askMacLater('chosenFiles', { pid: app.pid }).catch((): { files: string[] } => ({
    files: [],
  }));
  return file && !files.includes(file) ? [file] : files;
}

export async function itemFromMenu(
  under: ReturnType<typeof createUnder>,
  { app, title, raw, looked }: MenuJob,
): Promise<SentItem> {
  const found = (await looked) ?? {};
  const from = { app: app.name, title: found.page?.title || title, pageUrl: found.page?.url || '' };
  if (raw.trim()) return { ...from, kind: 'text', text: raw };
  if (app.bundleId === FINDER) {
    const paths = await finderFiles(found, app);
    if (paths.length) return { ...from, kind: 'files', paths };
  }
  const item = await under.itemFrom(found, app, title);
  if (item) return item;
  const shot = found.secure ? '' : await takeWindow(found).catch(() => '');
  if (!shot) throw new Error('There is nothing here to send. Select something first.');
  return { ...from, kind: 'screen', name: title || app.name, shot };
}
