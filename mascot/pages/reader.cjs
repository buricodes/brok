const { readScript } = require('./readpage.cjs');
const { closeQuietly } = require('./room.cjs');
const { load, wait, within } = require('./timing.cjs');

const WIDTH = 1120;
const HEIGHT = 700;
const IDLE_MS = 45_000;
const READ_MS = 35_000;
const LOOKS = 9;
const WORLD = 77;
const OFFLINE = [-105, -106, -109, -137];
const BLOCKED = -20;
const whyFailed = code => (OFFLINE.includes(code) ? 'offline' : code === BLOCKED ? 'local' : 'fail');

module.exports = function createReader({ BrowserWindow, room }) {
  let window = null;
  let idleTimer = null;

  function close() {
    clearTimeout(idleTimer);
    if (window && !window.isDestroyed()) window.destroy();
    window = null;
  }
  function hiddenWindow() {
    clearTimeout(idleTimer);
    if (window && !window.isDestroyed()) return window;
    window = new BrowserWindow({
      width: WIDTH,
      height: HEIGHT,
      show: false,
      frame: false,
      skipTaskbar: true,
      webPreferences: room.preferences({ offscreen: true, backgroundThrottling: false }),
    });
    window.webContents.setAudioMuted(true);
    window.webContents.setFrameRate(10);
    window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
    closeQuietly(window);
    return window;
  }
  async function readSettled(run, wish) {
    let page = null;
    let before = '';
    for (let look = 0; look < LOOKS; look++) {
      await wait(look ? 700 : 400);
      page = await run(readScript(wish));
      if (page.found && page.text && page.text === before) break;
      before = page.text;
    }
    return page;
  }
  async function takePicture(contents) {
    await wait(350);
    const image = await within(contents.capturePage(), 5000).catch(() => null);
    if (!image || image.isEmpty()) return {};
    const fitting = image.getSize().width > WIDTH ? image.resize({ width: WIDTH }) : image;
    return { picture: fitting.toJPEG(82).toString('base64') };
  }
  async function readOnce(wish) {
    const current = hiddenWindow();
    const { webContents } = current;
    const run = code => within(webContents.executeJavaScriptInIsolatedWorld(WORLD, [{ code }]), 6000);
    try {
      const { failed, status } = await load(current, wish.url);
      if (failed) return { error: whyFailed(failed) };
      const page = await readSettled(run, { ...wish, find: '' });
      if (!wish.parts) return { ...page, status };
      const withParts = await run(readScript({ ...wish, withParts: true }));
      return { ...withParts, ...(await takePicture(webContents)), status };
    } catch {
      return { error: 'slow' };
    } finally {
      if (!current.isDestroyed()) await within(current.loadURL('about:blank'), 2000).catch(close);
      clearTimeout(idleTimer);
      idleTimer = setTimeout(close, IDLE_MS);
    }
  }

  return async function read(wish) {
    if (!(await room.mayOpen(wish.url))) return { error: 'local' };
    const attempt = () => within(readOnce(wish), READ_MS).catch(() => ({ error: 'slow' }));
    const first = await attempt();
    if (first.error !== 'slow') return first;
    close();
    const second = await attempt();
    if (second.error === 'slow') close();
    return second;
  };
};
