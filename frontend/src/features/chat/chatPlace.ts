import { flushSync } from 'react-dom';

const NEAR_THE_END = 140;

export const scroller = () => document.getElementById('chat');

const isNearEnd = (chat: HTMLElement) =>
  chat.scrollHeight - chat.scrollTop - chat.clientHeight < NEAR_THE_END;

export function isAtChatEnd() {
  const chat = scroller();
  return !!chat && isNearEnd(chat);
}

export function goToChatEnd() {
  const chat = scroller();
  if (chat) chat.scrollTop = chat.scrollHeight;
}

export function keepEndInView(change: () => void) {
  const wasAtEnd = isAtChatEnd();
  flushSync(change);
  if (wasAtEnd) goToChatEnd();
}
