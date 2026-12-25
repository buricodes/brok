import { contextMenus, type MaybeItem, type WayOut } from '@/components/contextMenu/ContextMenus.ts';
import { tellMac, type MenuShown } from './bridge.ts';
import { BrokFace } from './BrokFace.tsx';

const MENU_LEAVES_MS = 140;

const choice = (label: string, icon: string, what: string): MaybeItem => ({
  label,
  icon,
  run: () => tellMac(what),
});

const forText = ({ canPutBack }: MenuShown) => [
  choice('Send to a Bot', 'send', 'send'),
  canPutBack && choice('Put it back', 'fresh', 'putBack'),
  choice('Write it better', 'spark', 'better'),
  choice('Make it shorter', 'less', 'shorter'),
  choice('Translate it', 'lang', 'translate'),
  choice('Ask Brok about it', 'chat', 'ask'),
  choice('Read aloud', 'speak', 'speak'),
  choice('Save as a snippet', 'edit', 'snippet'),
];
const forPlace = () => [
  choice('Send to a Bot', 'send', 'send'),
  choice('Ask about what is here', 'spark', 'askHere'),
  choice('Talk to Brok', 'mic', 'talk'),
  choice('Translate this chat', 'lang', 'translateChat'),
];

function contentOf(menu: MenuShown) {
  if (menu.secure)
    return { title: 'Brok never reads passwords', items: [choice('Talk to Brok', 'mic', 'talk')] };
  if (!menu.some) return { title: `Nothing selected in ${menu.app}`, items: forPlace() };
  return { title: `“${menu.text.replace(/\s+/g, ' ').trim()}”`, items: forText(menu) };
}

export function openChoices(menu: MenuShown) {
  const onClose = (way: WayOut) => {
    if (way === 'left') setTimeout(() => tellMac('close', menu.view), MENU_LEAVES_MS);
  };
  contextMenus.open({ ...menu.at, ...contentOf(menu), face: <BrokFace />, onClose });
}
