import type { Tab } from '../../logins/index.ts';
import * as Page from '../page.ts';
import { inPage } from './looking.ts';
import { PostStopped } from './stops.ts';
import { pause } from './waiting.ts';

export const tidyLines = (text: unknown) =>
  String(text || '')
    .replace(/\r/g, '')
    .replace(/\u00a0/g, ' ')
    .split('\n')
    .map(line => line.trimEnd())
    .join('\n')
    .trim();
export const writtenIn = async (tab: Tab, index: number) =>
  tidyLines(await inPage(tab, Page.readTextBox, index));

export async function write(tab: Tab, index: number, text: string) {
  if (!(await inPage(tab, Page.focusTextBox, index)))
    throw new PostStopped('fail', 'Brok could not reach the text box on X.');
  if (await writtenIn(tab, index))
    throw new PostStopped('fail', 'There was already something in the text box on X.');

  const lines = tidyLines(text).split('\n');
  for (const [number, line] of lines.entries()) {
    if (number) {
      const opensSuggestions = /(^|\s)[@#$]\w*$/.test(lines[number - 1]!);
      if (opensSuggestions) await tab.send('Input.insertText', { text: ' ' });
      await tab.key('Enter', 13);
      await pause(120);
    }
    if (line) await tab.send('Input.insertText', { text: line });
  }
  await pause(500);
  if ((await writtenIn(tab, index)) !== tidyLines(text))
    throw new PostStopped('fail', 'X did not take the words the way you wrote them.');
}
