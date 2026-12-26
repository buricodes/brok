import { MarkUpDialog, PhotoViewer, PictureViewer } from '@/features/pictures/index.ts';
import { callBrok } from '@/lib/api.ts';
import { saveFiles } from '@/lib/chatFiles.ts';
import { doneSchema } from '@/lib/saving.ts';
import type { LookKind } from '@/lib/windowActions.ts';
import { chatStore } from '../state/chatStore.ts';
import { dialogStore } from '../state/dialog.ts';
import { attempt, note } from '../state/note.ts';
import { isChatOpen } from '../state/place.ts';
import { markUpSignal } from '../state/signals.ts';
import { team } from '../state/team.ts';
import { openedBot } from './chat.ts';
import { openSettings } from './settings.ts';

const USUAL_SIDE = 1024;

function loadPicture(address: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const picture = new Image();
    picture.onload = () => resolve(picture);
    picture.onerror = () => reject(new Error('That picture could not be opened.'));
    picture.src = address;
  });
}

async function openMarkUp(address: string, name: string) {
  const { botId } = chatStore.state;
  const { naturalWidth, naturalHeight } = await loadPicture(address);
  const addKey = () => {
    dialogStore.close();
    openSettings('keys');
  };
  dialogStore.open(
    'markup',
    <MarkUpDialog
      agentId={botId}
      botName={team.nameOf(botId) ?? 'Brok'}
      picture={{
        address,
        name: name || 'Picture',
        width: naturalWidth || USUAL_SIDE,
        height: naturalHeight || USUAL_SIDE,
      }}
      isBotWorking={() => team.isWorking(botId)}
      listen={markUpSignal.listen}
      onAddKey={addKey}
      onClose={dialogStore.close}
    />,
  );
}
export const markUp = (address: string, name: string) => void attempt(() => openMarkUp(address, name));

const OWN_FILE = /\/files\/|\/brok\/app\/file\?|^data:image\/(?!svg)/;

const savePhoto = (address: string, name: string) =>
  void attempt(async () => {
    if (address.startsWith('data:')) await callBrok('save-photo', { picture: address, name }, doneSchema);
    else await saveFiles([address]);
    note('Saved in Downloads');
  });

function openPhoto(address: string, name: string) {
  const { mainBot, find } = team;
  const bot = (isChatOpen() && find(chatStore.state.botId)) || find(mainBot);
  const canMarkUp = isChatOpen() && !openedBot()?.room;
  dialogStore.open(
    'viewer',
    <PhotoViewer
      src={address}
      name={name}
      bot={bot ?? { id: mainBot, name: 'Brok', color: '', shape: '' }}
      mainBot={mainBot}
      onClose={dialogStore.close}
      onMarkUp={canMarkUp ? () => markUp(address, name) : undefined}
      onSave={OWN_FILE.test(address) ? () => savePhoto(address, name) : undefined}
    />,
  );
}

export function lookCloser(address: string, kind: LookKind, name = '') {
  if (kind === 'image') return openPhoto(address, name);
  dialogStore.open(
    'viewer',
    <PictureViewer src={address} kind={kind} name={name} onClose={dialogStore.close} />,
  );
}
