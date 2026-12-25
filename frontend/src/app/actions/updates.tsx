import { UpdateDialog } from '@/features/dialogs/index.ts';
import type { UpdateWords } from '@/features/sidebar/index.ts';
import { postToBrok } from '@/lib/api.ts';
import { doneSchema } from '@/lib/saving.ts';
import { account } from '../state/account.ts';
import { dialogStore } from '../state/dialog.ts';
import { attempt, note } from '../state/note.ts';

export function showUpdate() {
  const { update } = account.state;
  if (!update) return;
  const started = () => {
    dialogStore.close();
    void account.loadUpdate();
  };
  dialogStore.open(
    'update',
    <UpdateDialog
      latest={update.latest ?? ''}
      current={update.current ?? ''}
      notes={update.notes ?? ''}
      address={update.url ?? ''}
      canInstall={!!update.canInstall}
      isInstalled={!update.available}
      onStarted={started}
      onProblem={note}
      onClose={dialogStore.close}
    />,
  );
}

const tell = (address: string) =>
  attempt(async () => {
    await postToBrok(address, {}, doneSchema);
    await account.loadUpdate();
  });

const ACTIONS: Record<NonNullable<UpdateWords['action']>, () => void> = {
  update: showUpdate,
  again: () => void tell('/brok/update/install'),
  restart: () => void tell('/brok/update/restart'),
  news: () => {
    showUpdate();
    void tell('/brok/update/seen');
  },
};

export const actOnUpdate = (action: NonNullable<UpdateWords['action']>) => ACTIONS[action]();
