import { watchSchema, watchSignInSchema, type Watch } from '@shared/watches.ts';
import type { WatchChange } from '@/components/watch/WatchChoices.tsx';
import { callBrok } from '@/lib/api.ts';
import { doneSchema } from '@/lib/saving.ts';
import { wait } from '@/lib/wait.ts';
import { desk } from '../Desk.ts';
import type { PageTools } from '../tools.ts';
import type { RoutinesPageData } from '../useRoutinesData.ts';

const LEAST_LOOK_MS = 1100;

export function useWatchActions({ putWatch, dropWatch }: RoutinesPageData, tools: PageTools) {
  const change = async (id: string, wish: WatchChange) =>
    putWatch(await callBrok('watch-set', { id, ...wish }, watchSchema));

  return {
    change,
    pause: ({ id, on }: Watch) => change(id, { on: !on }),
    async lookNow(watch: Watch) {
      putWatch({ ...watch, busy: true });
      const [seen] = await Promise.all([
        callBrok('watch-now', { id: watch.id }, watchSchema),
        wait(LEAST_LOOK_MS),
      ]);
      putWatch(seen);
    },
    async stop({ id }: Watch, foldAway: () => Promise<unknown>) {
      await callBrok('watch-remove', { id }, doneSchema);
      desk.change({ stopping: '', openWatch: '' });
      await foldAway();
      dropWatch(id);
    },
    async signIn({ id }: Watch) {
      const { page } = await callBrok('watch-signin', { id }, watchSignInSchema);
      if (page) tools.onOpenApps();
    },
  };
}
export type WatchActions = ReturnType<typeof useWatchActions>;
