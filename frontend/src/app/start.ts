import { statusSchema } from '@shared/window.ts';
import { getFromBrok } from '@/lib/api.ts';
import { animateFaces } from '@/lib/faces/animateFaces.ts';
import { canDrawMascots, mascots } from '@/lib/mascots/index.ts';
import { openChat } from './actions/chat.ts';
import { lastChat } from './actions/lastChat.ts';
import { openWelcome } from './actions/overlays.ts';
import { openSettings } from './actions/settings.ts';
import { listenToBrok } from './news/events.ts';
import { account } from './state/account.ts';
import { meetings } from './state/meetings.ts';
import { attempt } from './state/note.ts';
import { tasksPage } from './state/tasks.ts';
import { team } from './state/team.ts';

const SET_UP_LEFT_AFTER_MS = 1500;
const UPDATE_EVERY_MS = 30 * 60_000;

const keyOfFace = (box: HTMLElement) =>
  `${box.dataset.fk ?? ''}${box.closest('aside') ? ':s' : ':m'}${box.dataset.at ?? ''}`;

function startFaces() {
  const isAsleep = () => !document.hasFocus();
  if (canDrawMascots()) {
    mascots().isResting = isAsleep;
    return;
  }
  animateFaces({
    isAsleep,
    keyOf: keyOfFace,
    isWorking: box => !!box.dataset.busy,
  });
}

function loadAccountNews() {
  void account.loadAccount();
  setTimeout(() => void account.loadSetUpLeft(), SET_UP_LEFT_AFTER_MS);
  void account.loadUpdate();
  setInterval(() => void account.loadUpdate(), UPDATE_EVERY_MS);
}

export async function startWindow(onReady: () => void) {
  startFaces();
  loadAccountNews();
  await team.refresh();
  const status = await getFromBrok('/brok/status', statusSchema).catch(() => null);
  listenToBrok();
  void meetings.loadHome().catch(() => undefined);
  tasksPage.news();
  const isSetUp = !!status?.setupDone;
  await attempt(() => openChat(isSetUp ? lastChat() : team.mainBot));
  onReady();
  if (!isSetUp) await attempt(() => openWelcome());
  else if (status.needsSetup) openSettings('models');
}
