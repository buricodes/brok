const { createGate } = require('./address.cjs');

// The one place websites are opened in: signed in for watching, with nothing else allowed.
module.exports = function createRoom({ session }) {
  const gate = createGate();
  let watching = null;
  function open() {
    if (watching) return watching;
    watching = session.fromPartition('persist:watch');
    watching.setUserAgent(watching.getUserAgent().replace(/\s(Electron|Brok|brok-mascot)\/[\w.-]+/g, ''));
    watching.webRequest.onBeforeRequest(({ url }, answer) => {
      gate(watching, url).then(
        ok => answer({ cancel: !ok }),
        () => answer({ cancel: true }),
      );
    });
    watching.setPermissionRequestHandler((_page, _permission, answer) => answer(false));
    watching.setPermissionCheckHandler(() => false);
    watching.on('will-download', event => event.preventDefault());
    return watching;
  }
  return {
    session: open,
    mayOpen: async url => /^https?:/.test(url) && gate(open(), url),
    preferences: (more = {}) => ({
      session: open(),
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      spellcheck: false,
      ...more,
    }),
  };
};
module.exports.closeQuietly = window =>
  window.webContents.on('will-prevent-unload', event => event.preventDefault());
