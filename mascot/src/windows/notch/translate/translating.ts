import { mac } from '../bridge.ts';
import { notch } from '../state/NotchStore.ts';
import type { Translation } from './types.ts';

const SHOWN_MS = 15_000;

export function startTranslating() {
  notch.change({ translationUntil: Date.now() + SHOWN_MS });
  mac().setTranslate(true);
}
export function stopTranslating() {
  notch.change({ translationUntil: 0 });
  mac().setTranslate(false);
}
export function takeTranslation(given: Translation | null) {
  const { translation: before, translationUntil } = notch.state;
  const translation = given ?? before;
  const last = translation.items.at(-1);
  const isNew = last && last.side !== 'you' && last.id !== (before.items.at(-1)?.id ?? '');
  const until = isNew ? Date.now() + SHOWN_MS : translationUntil;
  notch.change({ translation, translationUntil: translation.on ? until : 0 });
}
