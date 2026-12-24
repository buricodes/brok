const createOwnPages = require('./ownpage.cjs');
const createReader = require('./reader.cjs');
const createRoom = require('./room.cjs');
const createSignIn = require('./signin.cjs');

function oneAtATime(work) {
  let last = Promise.resolve();
  return (...given) => {
    const next = last.then(() => work(...given));
    last = next.catch(() => {});
    return next;
  };
}

module.exports = function createPages({ BrowserWindow, session, app }) {
  const room = createRoom({ session });
  const { check, save } = createOwnPages({ BrowserWindow, session });
  return {
    check,
    save: oneAtATime(save),
    read: oneAtATime(createReader({ BrowserWindow, room })),
    signIn: createSignIn({ BrowserWindow, app, room }),
  };
};
