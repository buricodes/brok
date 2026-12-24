const { load, wait, within } = require('./timing.cjs');

const OWN_PAGE = /^(http:\/\/127\.0\.0\.1:\d+)\/brok\/app\/page-frame\?/;
const CHECK_WORLD = 78;
const SAVE_WORLD = 79;
const SLIDE = { width: 1920, height: 1080 };
const PAPER_WIDTH = 794;
const SLIDES_MAX = 40;
const base64 = data => data.toString('base64');

// Opens a page a Bot made, cut off from everything but its own pictures.
module.exports = function createOwnPages({ BrowserWindow, session }) {
  function sealedWindow({ partition, mayLoad, ...size }) {
    const sealed = session.fromPartition(partition);
    sealed.webRequest.onBeforeRequest(({ url }, answer) =>
      answer({ cancel: !(mayLoad(url) || /^(data|blob):/.test(url)) }),
    );
    sealed.setPermissionRequestHandler((_page, _permission, answer) => answer(false));
    const window = new BrowserWindow({
      show: false,
      frame: false,
      skipTaskbar: true,
      ...size,
      webPreferences: {
        session: sealed,
        sandbox: true,
        contextIsolation: true,
        offscreen: true,
        backgroundThrottling: false,
      },
    });
    window.webContents.setAudioMuted(true);
    return window;
  }
  async function useWindow(window, url, ms, work) {
    const openAndWork = async () => {
      const { failed, status } = await load(window, url);
      return failed || status >= 400 ? { error: 'fail' } : work();
    };
    try {
      return await within(openAndWork(), ms);
    } catch {
      return { error: 'slow' };
    } finally {
      if (!window.isDestroyed()) window.destroy();
    }
  }

  async function check({ url }) {
    const [, home] = OWN_PAGE.exec(url) || [];
    if (!home) return { error: 'local' };
    const errors = new Set();
    const window = sealedWindow({
      partition: 'page-check',
      mayLoad: address => address === url || address.startsWith(`${home}/brok/app/page-image/`),
      width: 1000,
      height: 760,
    });
    const { webContents } = window;
    webContents.on('console-message', ({ level, message }) => {
      if (level === 'error' && errors.size < 12) errors.add(String(message).slice(0, 400));
    });
    return useWindow(window, url, 30_000, async () => {
      await wait(1100);
      const image = await within(webContents.capturePage(), 5000).catch(() => null);
      window.setContentSize(480, 760);
      await wait(250);
      const code = 'document.documentElement.scrollWidth > innerWidth + 2';
      const wide = await within(
        webContents.executeJavaScriptInIsolatedWorld(CHECK_WORLD, [{ code }]),
        3000,
      ).catch(() => false);
      return { errors: [...errors], wide, picture: smallPicture(image) };
    });
  }
  function smallPicture(image) {
    if (!image || image.isEmpty()) return '';
    return base64((image.getSize().width > 1000 ? image.resize({ width: 1000 }) : image).toJPEG(80));
  }

  async function printPaper({ webContents }) {
    const margins = { top: 0, bottom: 0, left: 0, right: 0 };
    return base64(await webContents.printToPDF({ printBackground: true, preferCSSPageSize: true, margins }));
  }
  async function pictureSlide({ webContents }, number) {
    const code = `new Promise(done => {
      document.querySelectorAll('.dsl').forEach((slide, i) => { slide.style.display = i === ${number} ? '' : 'none'; });
      requestAnimationFrame(() => requestAnimationFrame(done));
    })`;
    await webContents.executeJavaScriptInIsolatedWorld(SAVE_WORLD, [{ code }]);
    await wait(120);
    return base64((await webContents.capturePage({ x: 0, y: 0, ...SLIDE })).toPNG());
  }
  async function save({ url, as, deck, count }) {
    const [, home] = OWN_PAGE.exec(url) || [];
    if (!home) return { error: 'local' };
    const asPictures = deck && as === 'png';
    const window = sealedWindow({
      partition: 'page-save',
      mayLoad: address =>
        address.startsWith(`${home}/brok/app/page-frame?`) ||
        address.startsWith(`${home}/brok/app/page-image/`),
      width: asPictures ? SLIDE.width : PAPER_WIDTH,
      height: SLIDE.height,
      useContentSize: true,
      enableLargerThanScreen: true,
    });
    return useWindow(window, url, 80_000, async () => {
      await wait(deck ? 300 : 1300);
      if (!asPictures) return { files: [await printPaper(window)] };
      const files = [];
      for (let i = 0; i < Math.min(count, SLIDES_MAX); i++) files.push(await pictureSlide(window, i));
      return { files };
    });
  }
  return { check, save };
};
