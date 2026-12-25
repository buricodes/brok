import { MarkUpDialog, PictureViewer } from '@/features/pictures/index.ts';
import type { LookKind } from '@/lib/windowActions.ts';
import { chatStore } from '../state/chatStore.ts';
import { dialogStore } from '../state/dialog.ts';
import { attempt } from '../state/note.ts';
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

export function lookCloser(address: string, kind: LookKind, name = '') {
  const canMarkUp = kind === 'image' && isChatOpen() && !openedBot()?.room;
  dialogStore.open(
    'viewer',
    <PictureViewer
      src={address}
      kind={kind}
      name={name}
      onClose={dialogStore.close}
      onMarkUp={canMarkUp ? () => markUp(address, name) : undefined}
    />,
  );
}
