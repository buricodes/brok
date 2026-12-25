import type { PageHandle } from '@/features/routines/index.ts';
import type { PlaceOptions } from '@/lib/windowActions.ts';
import { placeStore } from './place.ts';

let page: PageHandle | null = null;
let shownBot = '';

const askedFor = ({ item, routine }: PlaceOptions) => ({ agentId: shownBot, item, routine });

export const routinesPage = {
  start(options: PlaceOptions) {
    page = null;
    shownBot = options.agentId ?? '';
    return askedFor(options);
  },
  ready: (given: PageHandle) => void (page = given),
  opened: () => (placeStore.is('routines') ? page : null),
  showAgain(options: PlaceOptions = {}) {
    const opened = routinesPage.opened();
    if (!opened) return false;
    if (options.agentId !== undefined) shownBot = options.agentId;
    opened.show(askedFor(options));
    return true;
  },
};
