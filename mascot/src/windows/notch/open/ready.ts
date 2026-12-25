import { openApp } from '../state/actions.ts';
import { notch } from '../state/NotchStore.ts';
import { tell } from '../state/post.ts';

export function openReady(id: string) {
  void tell('/brok/inbox/read', { id });
  openApp({ page: 'inbox', item: id });
}
export async function markRead(id: string) {
  await tell('/brok/inbox/read', { id });
  notch.flash('Marked as read');
}
export async function wantMore(id: string) {
  await tell('/brok/inbox/feedback', { id, verdict: 'more' });
  notch.flash('More like this');
}
