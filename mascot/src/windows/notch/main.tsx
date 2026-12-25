import { ContextMenuLayer } from '@/components/contextMenu/ContextMenu.tsx';
import { DrawingLayers } from '../drawing/index.ts';
import { mountWindow } from '../lib/mount.tsx';
import { mac } from './bridge.ts';
import { watchReplies } from './conversation/replies.ts';
import { startLiveliness } from './frame/liveliness.ts';
import { NotchFrame } from './frame/NotchFrame.tsx';
import { watchPointer } from './frame/pointer.ts';
import { shareCallSound } from './meeting/callSound.ts';
import { watchAlerts } from './news/alerts.ts';
import { watchNews } from './news/refreshNews.ts';
import { PeekDip } from './peek/PeekDip.tsx';
import { watchDrops } from './send/dropping.ts';
import { listenToTheApp } from './shortcuts.ts';
import { notch } from './state/NotchStore.ts';
import { BarDrop } from './topbar/BarDrop.tsx';
import './notch.css';

const TICK_MS = 1000;

mountWindow(
  <>
    <PeekDip />
    <BarDrop />
    <NotchFrame />
    <DrawingLayers mac={mac()} />
    <ContextMenuLayer />
  </>,
);
listenToTheApp();
shareCallSound();
watchPointer();
watchDrops();
startLiveliness();
void watchNews();
void watchReplies();
void watchAlerts();
setInterval(() => {
  if (notch.state.view !== 'talk') notch.tick();
}, TICK_MS);
