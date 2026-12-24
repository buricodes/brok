const LOAD_MS = 25_000;
const LEFT_FOR_ANOTHER_PAGE = -3;
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
const within = (promise, ms) =>
  Promise.race([
    promise,
    wait(ms).then(() => {
      throw new Error('slow');
    }),
  ]);

function load(window, url) {
  return new Promise(resolve => {
    const { webContents } = window;
    let status = 0;
    let failed = 0;
    let arrived = false;
    const listeners = {
      'did-navigate': (_event, address, code) => {
        if (address === 'about:blank') return;
        arrived = true;
        status = code;
      },
      'did-fail-load': (_event, code, _text, _url, isMainFrame) => {
        if (!isMainFrame || code === LEFT_FOR_ANOTHER_PAGE) return;
        failed = code;
        finish();
      },
      'did-stop-loading': () => arrived && finish(),
    };
    const timer = setTimeout(() => finish(), LOAD_MS);
    function finish() {
      clearTimeout(timer);
      for (const [name, listener] of Object.entries(listeners)) webContents.off(name, listener);
      resolve({ status, failed });
    }
    for (const [name, listener] of Object.entries(listeners)) webContents.on(name, listener);
    window.loadURL(url).catch(() => {});
  });
}

module.exports = { load, wait, within };
