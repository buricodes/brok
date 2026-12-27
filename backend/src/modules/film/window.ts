import { headersFor } from '../computers/index.ts';
import { Tab } from '../logins/index.ts';

export const SIZE = { width: 1280, height: 800 };

export async function openWindow(port: number) {
  const version = await (
    await fetch(`http://127.0.0.1:${port}/json/version`, {
      headers: headersFor(port),
      signal: AbortSignal.timeout(8000),
    })
  ).json();
  const browser = await Tab.open(port, version, { isBrowser: true });
  const { browserContextId } = (await browser.send('Target.createBrowserContext')) as {
    browserContextId: string;
  };
  const { targetId } = (await browser.send('Target.createTarget', {
    url: 'about:blank',
    browserContextId,
  })) as {
    targetId: string;
  };
  const tab = await Tab.open(port, { webSocketDebuggerUrl: `ws://x/devtools/page/${targetId}` });
  return {
    tab,
    async close() {
      tab.close();
      await browser.send('Target.disposeBrowserContext', { browserContextId }).catch(() => {});
      browser.close();
    },
  };
}

export async function prepare(tab: Tab) {
  await tab.send('Runtime.enable');
  await tab.send('Emulation.setDeviceMetricsOverride', { ...SIZE, deviceScaleFactor: 1, mobile: false });
  await tab.send('Emulation.setFocusEmulationEnabled', { enabled: true });
  await tab.send('Page.bringToFront');
}
