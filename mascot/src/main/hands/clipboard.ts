import { clipboard } from 'electron';
import type { NativeImage } from 'electron';
import { wait } from '../lib/wait.ts';

const FILES = 'public.file-url';
const PASTED_AFTER_MS = 350;

interface Kept {
  text?: string;
  html?: string;
  rtf?: string;
  image?: NativeImage;
}

export function keepClipboard() {
  if (clipboard.availableFormats().includes(FILES)) {
    const files = clipboard.readBuffer(FILES);
    return () => clipboard.writeBuffer(FILES, files);
  }
  const image = clipboard.readImage();
  const text = clipboard.readText();
  const html = clipboard.readHTML();
  const rtf = clipboard.readRTF();
  const kept: Kept = {
    ...(text ? { text } : {}),
    ...(html ? { html } : {}),
    ...(rtf ? { rtf } : {}),
    ...(image.isEmpty() ? {} : { image }),
  };
  return () => (Object.keys(kept).length ? clipboard.write(kept) : clipboard.clear());
}

export async function lendClipboard<Result>(
  { text, html }: { text: string; html?: string },
  use: () => Promise<Result>,
) {
  const restore = keepClipboard();
  if (html) clipboard.write({ text, html });
  else clipboard.writeText(text);
  const result = await use();
  await wait(PASTED_AFTER_MS);
  if (clipboard.readText() === text) restore();
  return result;
}
