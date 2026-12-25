import { Lighter } from '../../routines/index.ts';
import { goDaily, undoDaily } from './daily.ts';
import { startFresh } from './long.ts';
import { state } from './state.ts';

type Change = (id: string) => unknown;
const after =
  (change: Change) =>
  async ({ id }: { id?: string }) => {
    await change(String(id));
    return state();
  };

export const OPS = {
  savings: () => state(),
  'save-try': after(Lighter.start),
  'save-use': after(Lighter.use),
  'save-undo': after(Lighter.undo),
  'save-leave': after(Lighter.leave),
  'save-daily': after(goDaily),
  'save-daily-undo': after(undoDaily),
  'save-fresh': after(startFresh),
};
