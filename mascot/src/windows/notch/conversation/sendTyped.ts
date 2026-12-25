import { notch } from '../state/NotchStore.ts';
import { enter } from '../state/phase.ts';
import { sendToBrok } from '../state/post.ts';
import { cutConversation } from './conversation.ts';

export function sendTyped(text: string) {
  if (!text) return;
  const { isConversation, news } = notch.state;
  if (isConversation) cutConversation();
  void sendToBrok(news.main ?? '', text);
  enter('thinking', 'Thinking…', { heard: null });
}
