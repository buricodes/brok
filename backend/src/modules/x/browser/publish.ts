import type { Tab } from '../../logins/index.ts';
import { readAnswer, type Refused } from '../answer.ts';
import { BASE } from '../links.ts';
import * as Page from '../page.ts';
import type { Post } from '../types.ts';
import type { Answers } from './answers.ts';
import { attach, clipInBox } from './clip.ts';
import { checkPlace, openComposer, type Destination } from './composer.ts';
import { inPage, lookSafely } from './looking.ts';
import { DROPPED, PostStopped } from './stops.ts';
import { withNewTab } from './tabs.ts';
import { pause, waitFor } from './waiting.ts';
import { tidyLines, write, writtenIn } from './writing.ts';

interface Publication extends Destination {
  posts: Post[];
  onSending?: () => void;
}

const BUTTON_OFF = 'X kept its Post button switched off.';

async function fillIn(tab: Tab, posts: Post[], files: string[]) {
  for (const [index, post] of posts.entries()) {
    if (index) {
      await inPage(tab, Page.addThreadPost);
      if (!(await waitFor(() => inPage(tab, Page.hasTextBox, index), { ms: 6000 })))
        throw new PostStopped('fail', 'X did not open the next post of the thread.');
    }
    if (post.text) await write(tab, index, post.text);
    if (files[index]) await attach(tab, index, files[index]);
    await pause(900);
  }
  const canPress = () => inPage(tab, Page.postButton, false);
  if (!(await waitFor(canPress, { ms: files.some(Boolean) ? 120_000 : 8000 })))
    throw new PostStopped('fail', BUTTON_OFF);
  for (const [index, post] of posts.entries())
    if ((await writtenIn(tab, index)) !== tidyLines(post.text))
      throw new PostStopped('fail', 'The words on X changed before they went out.');
}

async function pressAndWait(tab: Tab, answers: Answers, amount: number) {
  const ids: string[] = [];
  let pressed = true;
  try {
    pressed = await inPage(tab, Page.postButton, true);
    if (!pressed) throw new PostStopped('fail', BUTTON_OFF);
    if (!(await waitFor(answers.started, { ms: 12_000, every: 200 }))) {
      const { notice } = await lookSafely(tab);
      throw new PostStopped('fail', notice || 'X did not take the click, so nothing was posted.');
    }
    for (let index = 0; index < amount; index++) {
      const received = await waitFor(() => answers.answer(index), { ms: 45_000, every: 200 });
      const answer = readAnswer(received?.body);
      if (answer.unsure) throw new PostStopped('unsure', DROPPED);
      if (!answer.id) throw new PostStopped((answer as Refused).why, (answer as Refused).text);
      ids.push(answer.id);
    }
    return ids;
  } catch (error) {
    if (error instanceof PostStopped) throw Object.assign(error, { ids });
    throw pressed
      ? new PostStopped('unsure', DROPPED, { ids })
      : new PostStopped('fail', 'X did not answer.');
  }
}

export async function publish(
  agentId: string,
  port: number,
  { to, posts, me, onSending = () => {} }: Publication,
) {
  const files: string[] = [];
  for (const [index, post] of posts.entries())
    files.push(post.clip ? await clipInBox(agentId, post.clip, index) : '');

  return withNewTab(port, to ? to.url : `${BASE}/compose/post`, async (tab, answers) => {
    await tab.send('Page.bringToFront');
    const view = await openComposer(tab, to);
    await checkPlace(tab, view, { to, me });
    await fillIn(tab, posts, files);
    await lookSafely(tab);
    if (answers.started()) throw new PostStopped('unsure', 'Something was already going out.');
    onSending();
    const ids = await pressAndWait(tab, answers, posts.length);
    await pause(1200);
    return { ids, me: view.me };
  });
}
