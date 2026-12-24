const fs = require('node:fs');
const path = require('node:path');

const SMALL_PICTURE = 48;
const WAKE_TRIES = 5;
const WAKE_PAUSE_MS = 110;
const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

module.exports = function createUnder({ kitLater, takePicture, isBrowser }) {
  async function read(at, app) {
    let found = await kitLater('under', at);
    if (!isBrowser(app.bundleId) || found.page) return found;
    for (let tries = 0; tries < WAKE_TRIES && !found.page && !found.secure; tries++) {
      found = await kitLater('under', { ...at, wake: true });
      if (!found.page) await wait(WAKE_PAUSE_MS);
    }
    await kitLater('release', { pids: [app.pid] });
    return found;
  }

  const bigEnough = frame => frame && frame.w >= SMALL_PICTURE && frame.h >= SMALL_PICTURE;

  async function itemFrom(found, app, title) {
    const from = { app: app.name, title: found.page?.title || title, pageUrl: found.page?.url || '' };
    if (found.secure) return null;
    if (found.file && fs.existsSync(found.file))
      return { ...from, title: path.dirname(found.file), kind: 'files', paths: [found.file] };
    const { picture, link, page } = found;
    if (bigEnough(picture?.frame))
      return {
        ...from,
        kind: 'picture',
        name: picture.name,
        pictureUrl: picture.url,
        shot: await takePicture(found, picture.frame).catch(() => ''),
      };
    if (/^https?:/.test(link?.url || '')) return { ...from, kind: 'link', url: link.url, name: link.name };
    if (/^https?:/.test(page?.url || '')) return { ...from, kind: 'link', url: page.url, name: page.title };
    return null;
  }

  return {
    find: (at, app) => read(at, app).catch(() => ({})),
    itemFrom,
  };
};
