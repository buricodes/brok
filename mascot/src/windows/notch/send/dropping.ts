import { wait } from '@/lib/wait.ts';
import { mac } from '../bridge.ts';
import { notch } from '../state/NotchStore.ts';
import { TILE_WIDTH } from './sendLook.ts';
import type { SendNews, SendView } from './types.ts';

const FAILED_MS = 4500;
const GULP_MS = 260;
const LONGEST_PAGE = 400_000;
const FAR = 1000;

const isDropping = () => notch.state.send?.mode === 'drop';

function show(send: SendView | null) {
  notch.change({ send, hotBot: '', ...(send?.mode === 'drop' && { isHovering: false }) });
  if (send?.mode !== 'failed') return;
  setTimeout(() => notch.state.send === send && show(null), FAILED_MS);
}
export function takeSendNews(news: SendNews | null) {
  if (news?.mode !== 'dropEnd') return show(news);
  if (isDropping()) show(null);
}

function tileAt({ clientX: x, clientY: y }: DragEvent) {
  const panel = document.getElementById('notch')?.getBoundingClientRect();
  if (!panel || y > panel.bottom + 24) return '';
  const [nearest] = [...document.querySelectorAll<HTMLElement>('[data-give]')]
    .map(tile => {
      const { left, width, bottom } = tile.getBoundingClientRect();
      const down = y > bottom + 40 ? FAR : Math.max(0, y - bottom);
      return { id: tile.dataset.give ?? '', across: Math.abs(x - left - width / 2), down };
    })
    .filter(({ across }) => across <= TILE_WIDTH / 2 + 4)
    .sort((a, b) => a.down - b.down || a.across - b.across);
  return nearest?.id ?? '';
}
function effectFor(allowed: string) {
  if (/copy|all|uninitialized/i.test(allowed)) return 'copy';
  return /link/i.test(allowed) ? 'link' : 'move';
}

function onDrag(event: DragEvent) {
  if (!isDropping()) return;
  event.preventDefault();
  const hotBot = tileAt(event);
  const { dataTransfer } = event;
  if (dataTransfer) dataTransfer.dropEffect = hotBot ? effectFor(dataTransfer.effectAllowed) : 'none';
  if (hotBot !== notch.state.hotBot) notch.change({ hotBot });
}

async function readDropped(transfer: DataTransfer) {
  const files = [...transfer.files].map(file => ({ file, path: mac().pathOf(file) }));
  const links = transfer.getData('text/uri-list').split(/\r?\n/);
  const given = {
    html: transfer.getData('text/html').slice(0, LONGEST_PAGE),
    link: links.find(line => line && !line.startsWith('#')),
    text: transfer.getData('text/plain'),
    paths: files.map(({ path }) => path).filter(Boolean),
  };
  const loose = files.filter(({ path }) => !path);
  const read = loose.map(async ({ file }) => ({
    name: file.name,
    bytes: new Uint8Array(await file.arrayBuffer()),
  }));
  return { ...given, files: await Promise.all(read) };
}

async function onDrop(event: DragEvent) {
  if (!isDropping() || !event.dataTransfer) return;
  event.preventDefault();
  const botId = tileAt(event);
  if (!botId) return show(null);
  const reading = readDropped(event.dataTransfer);
  document.querySelector(`[data-give="${CSS.escape(botId)}"] .face`)?.classList.add('gulp');
  const [given] = await Promise.all([reading, wait(GULP_MS)]);
  show({ mode: 'card', height: 0 });
  mac().dropped({ botId, ...given });
}

export function watchDrops() {
  addEventListener('dragenter', onDrag);
  addEventListener('dragover', onDrag);
  addEventListener('drop', event => void onDrop(event));
}
