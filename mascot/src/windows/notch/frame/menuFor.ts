import type { ReadyItem, WorkingBot } from '@shared/notch.ts';
import type { MenuContent } from '@/components/contextMenu/ContextMenus.ts';
import { mac } from '../bridge.ts';
import { startTalk } from '../conversation/startTalk.ts';
import { markRead, openReady, wantMore } from '../open/ready.ts';
import { openApp, showBot } from '../state/actions.ts';
import { notch } from '../state/NotchStore.ts';
import { startTranslating, stopTranslating } from '../translate/translating.ts';
import { stopJob } from '../work/stopJob.ts';

function jobMenu({ id, name, word }: WorkingBot): MenuContent {
  const { view, news } = notch.state;
  const isBrok = id === news.main;
  return {
    title: `${name} is ${word}`,
    items: [
      view !== 'bot' && { label: 'See every step', icon: 'search', run: () => showBot(id) },
      { label: 'Watch its screen', icon: 'screen', run: () => openApp({ takeover: id }) },
      isBrok
        ? { label: 'Tell it something', icon: 'mic', run: startTalk }
        : { label: 'Open the chat', icon: 'chat', run: () => openApp({ bot: id }) },
      { label: 'Stop the job', icon: 'stop', risky: true, run: () => stopJob(id) },
    ],
  };
}

const readyMenu = ({ id, title, botName, botId }: ReadyItem): MenuContent => ({
  title: title ?? '',
  items: [
    { label: 'Open', icon: 'open', run: () => openReady(id) },
    { label: `Open ${botName}’s chat`, icon: 'chat', run: () => openApp({ bot: botId }) },
    { label: 'More like this', icon: 'thumb', run: () => wantMore(id) },
    { label: 'Mark as read', icon: 'tick', run: () => markRead(id) },
  ],
});

function brokMenu(): MenuContent {
  const { on: isTranslating } = notch.state.translation;
  return {
    title: 'Brok',
    items: [
      { label: 'Talk to Brok', icon: 'mic', hint: '⌃ space', run: startTalk },
      { label: 'Type to Brok', icon: 'edit', run: () => mac().typeTo() },
      { label: 'Open Brok', icon: 'open', hint: '⌃⌘O', run: () => openApp() },
      { label: 'Your day', icon: 'clock', run: () => openApp({ page: 'day' }) },
      isTranslating
        ? { label: 'Stop translating', icon: 'lang', run: stopTranslating }
        : { label: 'Translate the chat', icon: 'lang', run: startTranslating },
    ],
  };
}

export function menuFor(target: Element): MenuContent | null {
  const { news, view, botView } = notch.state;
  const { job, ready } = target.closest<HTMLElement>('[data-job], [data-ready]')?.dataset ?? {};
  const jobId = job ?? (view === 'bot' ? botView : null);
  const working = news.working.find(({ id }) => id === jobId);
  if (working) return jobMenu(working);
  const item = news.ready.find(({ id }) => id === ready);
  if (item) return readyMenu(item);
  return view === 'talk' || view === 'ask' ? null : brokMenu();
}
