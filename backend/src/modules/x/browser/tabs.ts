import { headersFor } from '../../computers/index.ts';
import { Tab } from '../../logins/index.ts';
import { CREATE_POST, recordAnswers, type Answers } from './answers.ts';
import { pause } from './waiting.ts';

export interface BrowserPage {
  id: string;
  type: string;
  url: string;
  webSocketDebuggerUrl: string;
}

export const devtools = (port: number, route: string, options: Parameters<typeof fetch>[1] = {}) =>
  fetch(`http://127.0.0.1:${port}/json/${route}`, {
    headers: headersFor(port),
    signal: AbortSignal.timeout(8000),
    ...options,
  });

export async function withNewTab<Result>(
  port: number,
  url: string,
  work: (tab: Tab, answers: Answers) => Promise<Result>,
  wanted = CREATE_POST,
) {
  const page = (await (await devtools(port, 'new?about:blank', { method: 'PUT' })).json()) as BrowserPage;
  let tab: Tab | undefined;
  try {
    tab = await Tab.open(port, page);
    const answers = recordAnswers(tab, wanted);
    await tab.send('Network.enable');
    await tab.send('Emulation.setFocusEmulationEnabled', { enabled: true }).catch(() => {});
    await tab.send('Page.navigate', { url });
    await pause(1500);
    return await work(tab, answers);
  } finally {
    tab?.close();
    await devtools(port, `close/${page.id}`).catch(() => {});
  }
}
