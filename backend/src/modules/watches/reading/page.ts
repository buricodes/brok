import * as Platform from '../../../lib/platform.ts';
import { Fault } from '../../webRead/index.ts';
import { readInWindow } from './hiddenWindow.ts';
import { readQuickly } from './quick.ts';
import { lostFault } from './refusals.ts';
import type { Reading, Watch } from '../types.ts';

const WINDOW_MAY_HELP = ['blocked', 'lost', 'signin'];

function found<Page extends Reading>(page: Page) {
  if (page.lost) throw lostFault();
  return page;
}

const orFault = (other: unknown) => (error: unknown) => {
  throw error instanceof Fault ? error : other;
};

const readSameWay = async (watch: Watch) =>
  found(await readInWindow(watch).catch(orFault(new Fault('app', 'The Brok app was not open.'))));

async function readInWindowInstead(watch: Watch, trouble: unknown) {
  const page = await readInWindow(watch).catch(orFault(trouble));
  if (page.lost) throw trouble;
  watch.how = 'window';
  return page;
}

export async function readPage(watch: Watch): Promise<Reading> {
  if (watch.how === 'window') return readSameWay(watch);
  try {
    return found(await readQuickly(watch));
  } catch (error) {
    if (!Platform.MAC || !WINDOW_MAY_HELP.includes((error as Fault).kind)) throw error;
    return readInWindowInstead(watch, error);
  }
}
