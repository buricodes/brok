import { callBrok } from '@/lib/api.ts';
import { doneSchema } from '@/lib/saving.ts';
import type { Desk } from '../desk/Desk.ts';
import { keepPlace } from '../desk/keptPlace.ts';
import { finish } from '../desk/moves.ts';
import { isReady } from '../desk/state.ts';
import { FIRST_ASKS } from '../first/asks.ts';
import { attempt, choose, setUpNext } from './actions.ts';

const BRAIN_FIRST =
  'Brok needs a way to think before it can ask you anything. Set this up, then close this screen and Brok asks.';

export function giveFolder(desk: Desk, value: string) {
  return attempt(desk, async () => {
    await callBrok('welcome-save', { item: 'notes', value }, doneSchema);
    desk.hold({ isTyping: false });
  });
}

export async function pickFolder(desk: Desk, typed: string) {
  const { pickFolders } = desk.outside;
  if (pickFolders) {
    const [folder] = (await pickFolders()) ?? [];
    if (folder) void giveFolder(desk, folder);
    return;
  }
  if (!desk.now.isTyping) return desk.change({ isTyping: true, warning: '' });
  if (!typed) return desk.change({ warning: 'Type the folder first.' });
  void giveFolder(desk, typed);
}

export function stopUsingFolder(desk: Desk) {
  return attempt(desk, () => callBrok('notes-forget', {}, doneSchema));
}

export function askForInterview(desk: Desk) {
  const { isOnlyItem, isSettingUpAll, later } = desk.now;
  desk.hold({ later: { ...later, notes: false } });
  const isBrainReady = isReady(desk.now, 'brain');
  desk.hold({ wantsInterview: true });
  if (isOnlyItem && !isSettingUpAll && isBrainReady) return void finish(desk);
  desk.hold({ message: desk.outside.interview.title });
  keepPlace(desk.now);
  if (isSettingUpAll) return setUpNext(desk);
  if (!isOnlyItem) return desk.draw();
  choose(desk, 'brain');
  desk.change({ warning: BRAIN_FIRST });
}

export function refuseInterview(desk: Desk) {
  const wasAsked = desk.now.message === desk.outside.interview.title;
  desk.hold({ wantsInterview: false, ...(wasAsked && { message: FIRST_ASKS[0] }) });
  keepPlace(desk.now);
  desk.draw();
}
