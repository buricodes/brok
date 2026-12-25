import { UpdateDialog } from '@/features/dialogs/index.ts';
import { account } from '../state/account.ts';
import { dialogStore } from '../state/dialog.ts';
import { note } from '../state/note.ts';

export function showUpdate() {
  const { update } = account.state;
  if (!update) return;
  const started = () => {
    note('Updating Brok. It will open again in a moment.');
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
      onStarted={started}
      onProblem={note}
      onClose={dialogStore.close}
    />,
  );
}
