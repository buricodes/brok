const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { desktopCapturer, systemPreferences } = require('electron');

const LONGEST_EDGE = 2400;

module.exports = function createPictures({ kit }) {
  async function windowImage({ pid, window }) {
    if (!window || systemPreferences.getMediaAccessStatus('screen') !== 'granted') return null;
    const { id } = kit('windowId', { pid, ...window });
    if (!id) return null;
    const scale = Math.min(2, LONGEST_EDGE / Math.max(window.w, window.h));
    const thumbnailSize = { width: Math.round(window.w * scale), height: Math.round(window.h * scale) };
    const sources = await desktopCapturer.getSources({ types: ['window'], thumbnailSize });
    const image = sources.find(source => source.id.startsWith(`window:${id}:`))?.thumbnail;
    return image && !image.isEmpty() ? image : null;
  }
  function save(image) {
    const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'brok-shot-')), 'picture.png');
    fs.writeFileSync(file, image.toPNG());
    return file;
  }

  async function takeWindow(found) {
    const image = await windowImage(found);
    return image ? save(image) : '';
  }
  async function takePart(found, frame) {
    const image = await windowImage(found);
    if (!image) return '';
    const { window } = found;
    const size = image.getSize();
    const scale = size.width / window.w;
    const x = Math.max(0, Math.round((frame.x - window.x) * scale));
    const y = Math.max(0, Math.round((frame.y - window.y) * scale));
    const width = Math.min(size.width - x, Math.round(frame.w * scale));
    const height = Math.min(size.height - y, Math.round(frame.h * scale));
    return width > 0 && height > 0 ? save(image.crop({ x, y, width, height })) : '';
  }

  return { takeWindow, takePart };
};
