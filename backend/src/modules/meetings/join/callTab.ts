import { headersFor } from '../../computers/index.ts';
import { Tab } from '../../logins/index.ts';
import * as InCall from './inCall.ts';
import type { Spot } from './types.ts';

const SIZE = { width: 1280, height: 800 };
const VERSION_MS = 8000;
const ENTER = 13;

interface Answer<Value> {
  result: { value: Value };
  exceptionDetails?: object;
}

async function openTab(port: number) {
  const asked = await fetch(`http://127.0.0.1:${port}/json/version`, {
    headers: headersFor(port),
    signal: AbortSignal.timeout(VERSION_MS),
  });
  const browser = await Tab.open(port, await asked.json(), { isBrowser: true });
  const { browserContextId } = await browser.send<{ browserContextId: string }>(
    'Target.createBrowserContext',
  );
  const { targetId } = await browser.send<{ targetId: string }>('Target.createTarget', {
    url: 'about:blank',
    browserContextId,
  });
  const tab = await Tab.open(port, { webSocketDebuggerUrl: `ws://x/devtools/page/${targetId}` });
  const close = async () => {
    tab.close();
    await browser.send('Target.disposeBrowserContext', { browserContextId }).catch(() => {});
    browser.close();
  };
  return { tab, close };
}

export async function openCallTab(port: number) {
  const { tab, close } = await openTab(port);
  await tab.send('Emulation.setDeviceMetricsOverride', { ...SIZE, deviceScaleFactor: 1, mobile: false });
  await tab.send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await tab.send('Emulation.setLocaleOverride', { locale: 'en-GB' }).catch(() => {});

  async function ask<Given extends unknown[], Value>(work: (...given: Given) => Value, ...given: Given) {
    const { id: frameId } = await tab.frame();
    const world = { frameId, worldName: 'brok-call' };
    const { executionContextId: contextId } = await tab.send<{ executionContextId: number }>(
      'Page.createIsolatedWorld',
      world,
    );
    const words = given.map(value => JSON.stringify(value)).join(',');
    const { result, exceptionDetails } = await tab.send<Answer<Value>>('Runtime.evaluate', {
      contextId,
      returnByValue: true,
      expression: `(() => { const brokPage = (${InCall.readPage})(); return (${work})(${words}); })()`,
    });
    if (exceptionDetails) throw new Error('The call changed while Brok was reading it.');
    return result.value;
  }

  async function click({ x, y }: Spot) {
    const spot = { x, y, button: 'left', clickCount: 1 };
    await tab.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y });
    await tab.send('Input.dispatchMouseEvent', { type: 'mousePressed', ...spot });
    await tab.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...spot });
  }

  return {
    close,
    go: (url: string) => tab.send('Page.navigate', { url }),
    words: () => ask(InCall.pageWords),
    chat: () => ask(InCall.readChat),
    has: async (patterns: string[]) => !!(await ask(InCall.findControl, patterns)),
    async press(patterns: string[]) {
      const spot = await ask(InCall.findControl, patterns);
      if (spot) await click(spot);
      return !!spot;
    },
    async fill(patterns: string[], text: string) {
      const field = await ask(InCall.focusField, patterns, text);
      if (field && !field.isWritten) await tab.send('Input.insertText', { text });
      return !!field;
    },
    stillHolds: async (patterns: string[], text: string) =>
      !!(await ask(InCall.focusField, patterns, text))?.isWritten,
    enter: () => tab.key('Enter', ENTER),
  };
}

export type CallTab = Awaited<ReturnType<typeof openCallTab>>;
