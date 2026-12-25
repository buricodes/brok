import { wait } from '@/lib/wait.ts';
import { notch } from '../state/NotchStore.ts';
import type { Notice } from '../state/types.ts';
import { openApp } from '../state/actions.ts';
import { mac } from '../bridge.ts';
import { playCue } from '../voice/cues.ts';
import { stopSound } from '../voice/player.ts';

const FAULT_MS = 9000;

let close = () => {};

export function dismissNotice() {
  stopSound();
  close();
}

export async function showNotice(notice: Notice, job: (isClosed: () => boolean) => Promise<unknown>) {
  let isClosed = false;
  const closing = new Promise<void>(resolve => {
    close = () => {
      isClosed = true;
      resolve();
    };
  });
  notch.change({ notice });
  await Promise.race([job(() => isClosed), closing]);
  if (notch.state.notice === notice) notch.change({ notice: null });
}

export async function showFault(fault: Notice) {
  if (notch.state.notice) return;
  playCue('needs');
  await showNotice({ ...fault }, () => wait(FAULT_MS));
}
export function dropFault() {
  if (!notch.state.notice?.settingsPage) return;
  notch.change({ notice: null });
  close();
}

export function openNotice({ settingsPage, page, item, botId }: Notice) {
  dismissNotice();
  if (settingsPage) return openApp({ page: 'settings', view: settingsPage });
  if (page) return openApp({ page, item });
  openApp(botId ? { bot: botId } : null);
}
export function copyNotice({ message }: Notice) {
  mac().copyText(message ?? '');
  dismissNotice();
  notch.flash('Copied');
}
