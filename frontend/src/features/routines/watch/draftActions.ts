import { watchDraftSchema, type WatchDraft } from '@shared/watches.ts';
import type { DraftChange } from '@/components/watch/WatchDraftForm.tsx';
import { callBrok } from '@/lib/api.ts';
import { doneSchema, wordsOf } from '@/lib/saving.ts';
import { desk } from '../Desk.ts';
import type { PageTools } from '../tools.ts';

export function makeDraftActions(tools: PageTools, reload: () => Promise<unknown>) {
  return {
    async lookAt(link: string, agentId: string) {
      desk.change({ fault: '', isLooking: true, draft: null });
      try {
        desk.change({ draft: await callBrok('watch-draft', { link, agentId }, watchDraftSchema) });
        return true;
      } catch (problem) {
        desk.change({ fault: wordsOf(problem) });
        return false;
      } finally {
        desk.change({ isLooking: false });
      }
    },
    async change({ id }: WatchDraft, change: DraftChange) {
      desk.change({ draft: await callBrok('watch-draft-set', { id, ...change }, watchDraftSchema) });
    },
    async start(draft: WatchDraft) {
      try {
        const started = await callBrok('watch-start', { id: draft.id }, watchDraftSchema);
        desk.change({ draft: null, openWatch: started.watchId });
        await reload();
        tools.onNote(`${tools.botOf(started.agentId).name} is watching it now`);
      } catch (problem) {
        desk.change({ draft: { ...draft, fault: wordsOf(problem), status: 'ask' } });
      }
    },
    async leave({ id }: WatchDraft) {
      await callBrok('watch-no', { id }, doneSchema);
      desk.change({ draft: null });
    },
  };
}
export type DraftActions = ReturnType<typeof makeDraftActions>;
