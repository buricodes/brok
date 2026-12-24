const { closeQuietly } = require('./room.cjs');

module.exports = function createSignIn({ BrowserWindow, app, room }) {
  let open = null;
  return async function signIn({ url, title }) {
    if (!(await room.mayOpen(url))) return { error: 'local' };
    if (open && !open.isDestroyed()) open.close();
    const window = new BrowserWindow({
      width: 980,
      height: 760,
      title: title || 'Sign in',
      backgroundColor: '#ffffff',
      webPreferences: room.preferences(),
    });
    open = window;
    closeQuietly(window);
    window.on('page-title-updated', event => event.preventDefault());
    window.webContents.setWindowOpenHandler(() => ({
      action: 'allow',
      overrideBrowserWindowOptions: { width: 560, height: 720, webPreferences: room.preferences() },
    }));
    window.loadURL(url).catch(() => {});
    app.focus({ steal: true });
    window.focus();
    await new Promise(resolve => window.on('closed', resolve));
    if (open === window) open = null;
    room.session().flushStorageData();
    room
      .session()
      .cookies.flushStore()
      .catch(() => {});
    return { ok: true };
  };
};
