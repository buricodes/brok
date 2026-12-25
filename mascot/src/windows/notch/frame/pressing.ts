import type { MouseEvent, PointerEvent } from 'react';
import { contextMenus } from '@/components/contextMenu/ContextMenus.ts';
import { startTalk } from '../conversation/startTalk.ts';
import { openApp } from '../state/actions.ts';
import { notch } from '../state/NotchStore.ts';
import type { ViewName } from '../state/types.ts';
import { isMeetingLive } from '../state/viewOf.ts';
import { isSoundPlaying, stopSound } from '../voice/player.ts';
import { menuFor } from './menuFor.ts';

const DEAF_VIEWS: ViewName[] = ['answer', 'bot', 'card', 'done', 'meetAsk', 'meetDone'];
const NOTICES: ViewName[] = ['answer', 'done'];

let hasStoppedSpeech = false;

export function onNotchPress({ button, ctrlKey, target }: PointerEvent) {
  hasStoppedSpeech = false;
  const { phase, view } = notch.state;
  const isNotice = NOTICES.includes(view);
  const isSpeaking = phase === 'speaking' || (isNotice && isSoundPlaying());
  if (button || ctrlKey || !isSpeaking || (target as Element).closest('button, [role="button"]')) return;
  hasStoppedSpeech = true;
  if (isNotice) stopSound();
  else startTalk();
}

export function onNotchClick() {
  if (hasStoppedSpeech) {
    hasStoppedSpeech = false;
    return;
  }
  const { view, news } = notch.state;
  if (DEAF_VIEWS.includes(view)) return;
  const isInMeeting = isMeetingLive(notch.state) && !news.mac && ['closed', 'meet'].includes(view);
  if (isInMeeting) return openApp({ page: 'meeting' });
  startTalk();
}

export function onNotchMenu(event: MouseEvent) {
  event.preventDefault();
  const menu = menuFor(event.target as Element);
  if (menu) contextMenus.open({ x: event.clientX, y: event.clientY, ...menu });
}
