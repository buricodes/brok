const { execFile } = require('child_process');
const PLAYERS = { 'com.spotify.client': 'Spotify', 'com.apple.Music': 'Music' };
const PANES = {
  wifi: 'com.apple.wifi-settings-extension',
  sound: 'com.apple.Sound-Settings.extension',
  battery: 'com.apple.Battery-Settings.extension',
  automation: 'com.apple.preference.security?Privacy_Automation',
};
const DO = { toggle: 'playpause', next: 'next track', back: 'previous track' };

const STOPS = 24;
function blend(row) {
  const mid = list => list.sort((a, b) => a - b)[list.length >> 1];
  const step = row.length / STOPS;
  const out = [];
  for (let n = 0; n < STOPS; n++) {
    const part = row.slice(Math.floor(n * step), Math.floor((n + 1) * step));
    const c = [0, 1, 2].map(k => mid(part.map(p => p[k])));
    out.push(c[0] + c[1] + c[2] < 9 ? null : c);
  }
  const seen = out.filter(Boolean);
  if (!seen.length || seen.reduce((t, c) => t + c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11, 0) / seen.length > 90)
    return null;
  return out.map((c, n) => c || out.slice(n).find(Boolean) || seen.at(-1)).map(c => `rgb(${c.join(',')})`);
}

module.exports = function createTopBar({
  ipcMain,
  screen,
  shell,
  kitLater,
  prefs,
  savePrefs,
  win,
  display,
  barRow,
  follow,
}) {
  let sound = null;
  let music = null;
  let player = '';
  let asked = false;
  let last = '';
  let busy = false;
  let reading = false;
  let started = false;
  let shown = false;
  let mac = false;
  let items = [];
  let menus = [];
  let itemsAt = 0;
  let loading = false;
  let high = 33;
  let before = 0;
  let colours = null;
  let tinting = false;
  let tintedAt = 0;
  let notch = 380;
  let at = { x: 0, y: 0 };
  const frame = () => {
    const d = display();
    return { d, inset: Math.max(0, d.workArea.y - d.bounds.y) };
  };
  const where = () => {
    const { x, y, width: w, height: h } = frame().d.bounds;
    return { x, y, w, h };
  };

  async function readSound() {
    const r = await kitLater('sound');
    const one = (r.devices || []).find(d => d.speaker?.usual);
    sound = one
      ? { name: one.name, kind: one.kind, level: one.speaker.level, muted: one.speaker.muted }
      : null;
  }
  async function readPlayer() {
    const ids = (await kitLater('running')).map(a => a.bundleId);
    const found = Object.keys(PLAYERS).filter(id => ids.includes(id));
    if (!found.includes(player)) {
      player = found[0] || '';
      music = null;
    }
  }
  async function readMusic() {
    if (reading) return;
    reading = true;
    try {
      await readTrack();
    } finally {
      reading = false;
    }
  }
  async function readTrack() {
    if (!player) {
      music = null;
      return;
    }
    if (!prefs.musicOk && !asked) {
      music = { app: PLAYERS[player], state: 'unread' };
      return;
    }
    const spotify = player === 'com.spotify.client';
    const out = await osaText(`if application id "${player}" is running then
tell application id "${player}"
if player state is stopped then return "stopped"
set t to current track
set AppleScript's text item delimiters to "\\n"
return {player state as text, name of t, artist of t, (duration of t) as text, (player position) as text${spotify ? ', artwork url of t' : ''}} as text
end tell
end if
return "stopped"`);
    if (out.error) {
      music = { app: PLAYERS[player], state: out.denied ? 'denied' : 'stopped' };
      if (out.denied && prefs.musicOk) {
        prefs.musicOk = false;
        savePrefs();
      }
      return;
    }
    if (!prefs.musicOk) {
      prefs.musicOk = true;
      savePrefs();
    }
    const [state, title, artist, long, at, art] = out.text.split('\n');
    const num = v => Number(String(v || '').replace(',', '.')) || 0;
    if (state !== 'playing' && state !== 'paused') {
      music = { app: PLAYERS[player], state: 'stopped' };
      return;
    }
    music = {
      app: PLAYERS[player],
      state,
      title,
      artist,
      length: spotify ? num(long) / 1000 : num(long),
      at: num(at),
      read: Date.now(),
      art: /^https:\/\//.test(art || '') ? art : '',
    };
  }
  const osaText = script =>
    new Promise(resolve =>
      execFile('/usr/bin/osascript', ['-e', script], { timeout: 60_000 }, (e, out, err) =>
        resolve(
          e
            ? { error: true, denied: /-1743|not allowed|not authori/i.test(String(err)), text: '' }
            : { text: String(out).trim() },
        ),
      ),
    );

  function send(more) {
    const s = {
      shown,
      mac,
      menu: false,
      items: shown ? items : [],
      menus,
      x: at.x,
      y: at.y,
      height: high,
      colours,
      sound,
      music,
      ...more,
    };
    const key = JSON.stringify(s);
    if (key === last) return;
    last = key;
    win()?.webContents.send('top-bar', s);
  }
  async function readColours() {
    if (tinting || Date.now() - tintedAt < 30_000) return;
    tinting = true;
    try {
      await new Promise(r => setTimeout(r, 450));
      if (!shown) return;
      const row = await barRow?.(frame().d, Math.round(high) - 3);
      if (!row || !shown) return;
      tintedAt = Date.now();
      colours = blend(row);
      send();
    } catch {
    } finally {
      tinting = false;
    }
  }
  async function readItems() {
    if (loading || Date.now() - itemsAt < 2500) return;
    loading = true;
    const { d } = frame();
    try {
      const r = await kitLater('barItems');
      items = (r.items || [])
        .filter(i => i.x >= d.bounds.x && i.x + 4 < d.bounds.x + d.bounds.width)
        .map(i => ({ ...i, x: Math.round(i.x - d.bounds.x), w: Math.round(i.w) }));
      const mine = (r.menus || [])
        .filter(i => i.x >= d.bounds.x && i.x < d.bounds.x + d.bounds.width)
        .map(i => ({ x: Math.round(i.x - d.bounds.x), w: Math.round(i.w) }));
      if (mine.length) menus = mine;
      itemsAt = Date.now();
      await readSound();
      await readPlayer();
      if (prefs.musicOk) readMusic().catch(() => {});
    } catch {
    } finally {
      loading = false;
    }
  }
  async function look() {
    if (busy || !started) return;
    busy = true;
    try {
      const { d } = frame();
      const p = screen.getCursorScreenPoint();
      const x = p.x - d.bounds.x;
      const y = p.y - d.bounds.y;
      const near = prefs.topBar !== false && d.internal && x >= 0 && x < d.bounds.width && y >= 0 && y < 40;
      if (!near && !shown) return;
      const bar = prefs.topBar !== false && d.internal ? await kitLater('topBar', where()) : null;
      shown = !!bar?.shown && (near || bar.hides);
      if (shown && bar.high >= 20 && bar.high === before) high = bar.high;
      before = shown ? bar.high : 0;
      if (shown) {
        readItems();
        readColours();
      }
      mac = shown && bar.hides && (mac || Math.abs(x - d.bounds.width / 2) > notch / 2 + 6);
      at = { x, y };
      follow?.();
      send({ menu: !!bar?.menu });
    } catch {
    } finally {
      busy = false;
    }
  }
  const edge = () => {
    const p = screen.getCursorScreenPoint();
    const { d } = frame();
    return (
      p.y - d.bounds.y <= 3 && p.y >= d.bounds.y && p.x >= d.bounds.x && p.x < d.bounds.x + d.bounds.width
    );
  };
  function loop() {
    look().finally(() => setTimeout(loop, shown ? 60 : edge() ? 40 : 180));
  }

  ipcMain.on('top-bar-do', async (_e, { what, value }) => {
    if (what === 'hello') {
      last = '';
      return;
    }
    if (what === 'width') {
      notch = Number(value) || notch;
      return;
    }
    if (what === 'look') {
      if (value === 'sound') await readSound().catch(() => {});
      if (value === 'music' && player) {
        if (!prefs.musicOk) {
          if (asked) return;
          asked = true;
        }
        await readMusic().catch(() => {});
      }
      return send();
    }
    if (what === 'level' && sound) {
      sound.level = Math.max(0, Math.min(100, Math.round(Number(value) || 0)));
      sound.muted = false;
      await kitLater('soundLevel', { side: 'speaker', name: sound.name, level: sound.level }).catch(() => {});
      return;
    }
    if (what === 'music' && player && DO[value]) {
      await osaText(`tell application id "${player}" to ${DO[value]}`);
      await new Promise(r => setTimeout(r, 250));
      await readMusic().catch(() => {});
      return send();
    }
    if (what === 'open') {
      if (value === 'music' && player) return void osaText(`tell application id "${player}" to activate`);
      if (value === 'clock') return void shell.openPath('/System/Applications/Calendar.app');
      if (PANES[value]) shell.openExternal(`x-apple.systempreferences:${PANES[value]}`);
    }
  });
  return {
    start() {
      started = true;
      loop();
      setTimeout(readItems, 4000);
    },
    look,
    hide() {
      shown = mac = false;
      send();
    },
  };
};
