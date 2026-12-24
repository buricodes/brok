const { clipboard } = require('electron');
const { wait } = require('./timing.cjs');

function keepClipboard() {
  const formats = clipboard.availableFormats();
  if (formats.includes('public.file-url')) {
    const buf = clipboard.readBuffer('public.file-url');
    return () => clipboard.writeBuffer('public.file-url', buf);
  }
  const image = clipboard.readImage();
  const saved = { text: clipboard.readText(), html: clipboard.readHTML(), rtf: clipboard.readRTF() };
  if (!image.isEmpty()) saved.image = image;
  for (const k of Object.keys(saved)) if (!saved[k]) delete saved[k];
  return () => (Object.keys(saved).length ? clipboard.write(saved) : clipboard.clear());
}

async function lendClipboard({ text, html }, use) {
  const restore = keepClipboard();
  if (html) clipboard.write({ text, html });
  else clipboard.writeText(text);
  const result = await use();
  await wait(350);
  if (clipboard.readText() === text) restore();
  return result;
}

module.exports = { keepClipboard, lendClipboard };
