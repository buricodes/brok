import { lookCloser, markUp } from '../actions/pictures.tsx';
import { fileAddress } from '@/lib/fileAddress.ts';
import type { MaybeItem } from '@/components/contextMenu/ContextMenus.ts';
import { openChat, openedBot } from '../actions/chat.ts';
import { reveal } from '../actions/files.ts';
import { chatStore } from '../state/chatStore.ts';
import { messageBox } from '../state/messageBox.ts';
import { team } from '../state/team.ts';
import { copy, deletes, pickBot, sendAndSay, type Menu } from './entries.tsx';

const FILE_PAGE = '/brok/app/file';
const CAN_BE_MARKED = /\.(png|jpe?g|webp|gif)$/i;
const HAS_ENDING = /\.[a-z0-9]{1,8}$/i;
const PICTURES = '[data-look], img[data-large], video[data-large]';

function pathInAddress(address = '') {
  if (!address.startsWith(FILE_PAGE)) return '';
  return new URL(address, location.href).searchParams.get('path') ?? '';
}

export function pathUnder(target: Element) {
  const held = target.closest<HTMLElement>('[data-path]')?.dataset.path;
  if (held) return held;
  const shown = target.closest<HTMLElement>(PICTURES);
  return pathInAddress(shown?.dataset.look ?? shown?.getAttribute('src') ?? '');
}

export const giveToBot = (file: { path: string; name: string; size?: number }, bots = team.state.agents) =>
  pickBot('Give it to a Bot', bots, async bot => {
    await openChat(bot.id);
    messageBox.addFile(file);
  });

function pictureItems(path: string, name: string, shown: HTMLElement): MaybeItem[] {
  const isVideo = shown.dataset.kind === 'video' || shown instanceof HTMLVideoElement;
  const canMark = !openedBot()?.room && !isVideo && CAN_BE_MARKED.test(name);
  const address = fileAddress(path);
  return [
    {
      label: 'Look closer',
      icon: 'search',
      run: () => lookCloser(address, isVideo ? 'video' : 'image', name),
    },
    canMark && { label: 'Mark it up', icon: 'edit', run: () => markUp(address, name) },
  ];
}

export function fileMenu(path: string, target: Element): Menu {
  const name = path.split('/').findLast(Boolean) ?? path;
  const shown = target.closest<HTMLElement>(PICTURES);
  const { botId: agentId } = chatStore.state;
  return {
    title: name,
    items: [
      ...(shown ? pictureItems(path, name, shown) : []),
      { label: 'Open', icon: 'open', run: () => reveal(path, true) },
      { label: 'Show in Finder', icon: 'folder', run: () => reveal(path, false) },
      giveToBot({ path, name }),
      copy(path, 'Copy its path', 'Path copied'),
      path.startsWith('/') &&
        HAS_ENDING.test(name) &&
        deletes('Move to Trash', sendAndSay('trash', { path, agentId }, `${name} is in the Trash`)),
    ],
  };
}
