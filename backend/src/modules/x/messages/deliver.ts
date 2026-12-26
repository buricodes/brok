import type { Tab } from '../../logins/index.ts';
import { readAnswer, type Refused } from '../answer.ts';
import {
  DROPPED,
  inPage,
  lookSafely,
  pause,
  PostStopped,
  tidyLines,
  waitFor,
  waitUntilLoaded,
  withNewTab,
} from '../browser/index.ts';
import { BASE } from '../links.ts';
import * as Page from './page.ts';

interface Delivery {
  handle: string;
  text: string;
  me: string;
  onPressing: () => void;
}
type Answers = Parameters<Parameters<typeof withNewTab>[2]>[1];

const SENDS_MESSAGE = /\/dm\/new2?\.json|\/(useSendMessageMutation|SendMessageMutation|SendDm\w*)(\?|$)/;
const ONE_TO_ONE = /^\/(messages|i\/chat)\/\d+[-:]\d+\/?$/;
const MADE = /"(id|id_str|event_id|message_id|dm_id|rest_id|encoded_message_event)"\s*:\s*"?\w/;
const NOT_MADE = /"__typename"\s*:\s*"\w*(Fail|Error)/;
const SHIFT = 8;
const ENTER = { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, modifiers: SHIFT };

const view = (tab: Tab) => inPage(tab, Page.talkView);

async function openTalk(tab: Tab, { handle, me }: Delivery) {
  const isTheirs = (path: string) => path.toLowerCase() === `/${handle.toLowerCase()}`;
  const profile = await waitUntilLoaded(tab, page => page.gone || (page.me && isTheirs(page.path)));
  if (profile.gone) throw new PostStopped('gone', `X does not show @${handle} any more.`);
  if (me && profile.me.toLowerCase() !== me.toLowerCase())
    throw new PostStopped('who', `X is signed in as @${profile.me} now, not @${me}.`, { me: profile.me });
  if (!(await waitFor(async () => (await view(tab)).canMessage, { ms: 8000 })))
    throw new PostStopped('closed', `@${handle} does not take private messages from you.`);
  await inPage(tab, Page.openTalk);
  const talk = await waitFor(
    async () => {
      await lookSafely(tab);
      const next = await view(tab);
      return next.wantsCode || (next.hasBox && !isTheirs(next.path)) ? next : null;
    },
    { ms: 15_000 },
  );
  if (talk?.wantsCode) throw new PostStopped('check', 'X wants the passcode for your private messages.');
  if (!talk) throw new PostStopped('fail', 'X did not open the conversation.');
  if (!ONE_TO_ONE.test(talk.path))
    throw new PostStopped('fail', 'X opened something other than a talk between two people.');
  return profile.me;
}

const writtenIn = async (tab: Tab) => tidyLines((await view(tab)).written);

async function write(tab: Tab, text: string) {
  if (!(await inPage(tab, Page.focusTalkBox)))
    throw new PostStopped('fail', 'Brok could not reach the message box on X.');
  if (await writtenIn(tab))
    throw new PostStopped('fail', 'There was already something in the message box on X.');
  for (const [place, line] of tidyLines(text).split('\n').entries()) {
    if (place) {
      await tab.send('Input.dispatchKeyEvent', { type: 'keyDown', text: '\r', ...ENTER });
      await tab.send('Input.dispatchKeyEvent', { type: 'keyUp', ...ENTER });
      await pause(120);
    }
    if (line) await tab.send('Input.insertText', { text: line });
  }
  await pause(500);
}

async function pressAndWait(tab: Tab, answers: Answers) {
  if (!(await inPage(tab, Page.pressSendMessage)))
    throw new PostStopped('fail', 'X kept its Send button switched off.');
  const wasTaken = async () => answers.started() > 0 || !(await writtenIn(tab));
  if (!(await waitFor(wasTaken, { ms: 12_000, every: 200 })))
    throw new PostStopped('fail', 'X did not take the click, so nothing was sent.');
  const received = await waitFor(() => answers.answer(0), { ms: 30_000, every: 200 });
  if (!received?.body) throw new PostStopped('unsure', DROPPED);
  const answer = readAnswer(received.body);
  if ((answer as Refused).why) throw new PostStopped((answer as Refused).why, (answer as Refused).text);
  if (isRefusal(received.status))
    throw new PostStopped('fail', `X refused the message (${received.status}).`);
  if (!saysItWasMade(received.body, received.status)) throw new PostStopped('unsure', DROPPED);
}

const isRefusal = (status: number) => status >= 400 && status < 500;
const saysItWasMade = (body: string, status: number) =>
  status >= 200 && status < 300 && MADE.test(body) && !NOT_MADE.test(body);

export const deliver = (port: number, delivery: Delivery) =>
  withNewTab(
    port,
    `${BASE}/${delivery.handle}`,
    async (tab, answers) => {
      await tab.send('Page.bringToFront');
      const me = await openTalk(tab, delivery);
      await write(tab, delivery.text);
      if (answers.started()) throw new PostStopped('unsure', 'Something was already going out.');
      if ((await writtenIn(tab)) !== tidyLines(delivery.text))
        throw new PostStopped('fail', 'X did not take the words the way you wrote them.');
      if (!(await waitFor(async () => (await view(tab)).canSend, { ms: 8000 })))
        throw new PostStopped('fail', 'X kept its Send button switched off.');
      delivery.onPressing();
      await pressAndWait(tab, answers);
      return me;
    },
    SENDS_MESSAGE,
  );
