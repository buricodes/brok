import { refresh } from '../queries.ts';
import { dialogStore } from '../state/dialog.ts';
import { routinesPage } from '../state/routinesPage.ts';
import { tasksPage } from '../state/tasks.ts';

const timers = new Map<string, number>();

function refreshSoon(name: string, ms: number, isWanted = () => true) {
  clearTimeout(timers.get(name));
  const timer = window.setTimeout(() => {
    if (isWanted()) void refresh(name);
  }, ms);
  timers.set(name, timer);
}

const SETTINGS_NEWS = ['rules', 'apps', 'signins', 'gfiles'];
const isAboutWork = (family: string) => /task|automation/i.test(family);

const HEARERS: Record<string, () => void> = {
  savings: () => refreshSoon('savings', 300, () => dialogStore.state.isOpen),
  library: () => void refresh('library'),
  watches: () => refreshSoon('routines', 120, () => !!routinesPage.opened()),
  pages() {
    void refresh('library');
    void refresh('deck');
    refreshSoon('pages', 100);
  },
};

export function hearFamilies(families: string[]) {
  for (const family of new Set(families)) {
    if (SETTINGS_NEWS.includes(family)) void refresh(family);
    if (Object.hasOwn(HEARERS, family)) HEARERS[family]?.();
  }
  if (!families.some(isAboutWork)) return;
  tasksPage.news();
  routinesPage.showAgain();
}
