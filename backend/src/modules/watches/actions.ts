import { changeWatch, removeWatch, signIn } from './changing.ts';
import { draftOut } from './draftCards.ts';
import { changeDraft, draft, dropDraft } from './drafts.ts';
import { look } from './looking.ts';
import { mainBotId } from './repository.ts';
import { list } from './shown.ts';
import { startWatching } from './starting.ts';
import type { DraftChange, WatchChange } from './types.ts';

interface Asked {
  id: string;
}

export const OPS = {
  watches: ({ agentId }: { agentId?: string }) => ({ list: list(agentId) }),
  'watch-draft': async ({ agentId, link }: { agentId?: string; link: string }) =>
    draftOut(await draft(agentId || mainBotId()!, { link })),
  'watch-draft-set': (change: DraftChange) => changeDraft(change),
  'watch-start': ({ id }: Asked) => startWatching(id),
  'watch-no': ({ id }: Asked) => dropDraft(id),
  'watch-now': ({ id }: Asked) => look(id, true),
  'watch-set': (change: Asked & WatchChange) => changeWatch(change.id, change),
  'watch-remove': ({ id }: Asked) => removeWatch(id),
  'watch-signin': ({ id }: Asked) => signIn(id),
};
