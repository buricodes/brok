const { app, BrowserWindow, globalShortcut, ipcMain, screen, Tray, Menu, nativeImage, systemPreferences } = require('electron');
const { spawn } = require('node:child_process');
const path = require('node:path');

const HOTKEY = process.env.BROK_MASCOT_HOTKEY || 'Control+Command+B';
const DICTATE_HOTKEY = process.env.BROK_DICTATE_HOTKEY || 'Control+Command+D';
const isMac = process.platform === 'darwin';
let win = null;
let tray = null;
let tap = null;
let armTimer = null;
let talking = false;

function targetDisplay() {
  if (isMac) return screen.getAllDisplays().find((x) => x.internal) || screen.getPrimaryDisplay();
  return screen.getPrimaryDisplay();
}

function createWindow() {
  const d = targetDisplay();
  const b = d.bounds, wa = d.workArea;
  const bounds = isMac
    ? { x: b.x, y: b.y, width: b.width, height: b.height }
    : { x: Math.round(wa.x + (wa.width - 470) / 2), y: wa.y, width: 470, height: 150 };
  win = new BrowserWindow({
    x: bounds.x,
    y: bounds.y,
    width: bounds.width,
    height: bounds.height,
    frame: false,
    transparent: true,
    hasShadow: false,
    resizable: false,
    movable: false,
    skipTaskbar: true,
    alwaysOnTop: true,
    fullscreenable: false,
    focusable: false,
    enableLargerThanScreen: true,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), backgroundThrottling: false },
  });
  win.setAlwaysOnTop(true, 'screen-saver');
  win.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });
  win.setIgnoreMouseEvents(true, { forward: true });
  win.loadFile(path.join(__dirname, 'index.html'));
  if (isMac) {
    const force = () => win && win.setBounds(bounds);
    win.once('ready-to-show', force);
    win.webContents.once('did-finish-load', force);
    setTimeout(force, 400);
  }
}

function setupTray() {
  const img = nativeImage.createFromPath(path.join(__dirname, 'brok.png')).resize({ width: 18, height: 18 });
  tray = new Tray(img);
  tray.setToolTip('Brok');
  tray.setContextMenu(Menu.buildFromTemplate([
    { label: `Talk to Brok (${HOTKEY})`, click: () => win?.webContents.send('ptt-toggle') },
    { type: 'separator' },
    { label: 'Quit Brok mascot', click: () => app.quit() },
  ]));
}

function startTalk() { if (!talking) { talking = true; win?.webContents.send('ptt-start'); } }
function stopTalk() { if (talking) { talking = false; win?.webContents.send('ptt-stop'); } }

function startTap() {
  if (!isMac) return;
  const bin = path.join(__dirname, 'ptt-tap');
  tap = spawn(bin, [], { stdio: ['ignore', 'pipe', 'pipe'] });
  let buf = '';
  tap.stdout.on('data', (d) => {
    buf += d.toString();
    let i;
    while ((i = buf.indexOf('\n')) >= 0) {
      const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
      if (line === 'TOGGLE') win?.webContents.send('ptt-toggle');
      else if (line === 'DICTATE_DOWN') win?.webContents.send('dictate-start');
      else if (line === 'DICTATE_UP') win?.webContents.send('dictate-stop');
    }
  });
  tap.stdout.on('data', (d) => { if (/READY/.test(d.toString())) console.error('[ptt] tap ready'); });
  tap.stderr.on('data', (d) => console.error('[ptt] ' + d.toString().trim()));
  tap.on('exit', (c) => { console.error('[ptt] tap exited ' + c); tap = null; });
}

app.whenReady().then(() => {
  if (isMac) {
    app.dock?.hide();
    try { systemPreferences.isTrustedAccessibilityClient(true); } catch {}
  }
  createWindow();
  setupTray();
  startTap();
  globalShortcut.register(HOTKEY, () => win?.webContents.send('ptt-toggle'));
  globalShortcut.register(DICTATE_HOTKEY, () => win?.webContents.send('dictate-toggle'));
});

ipcMain.on('interactive', (_e, yes) => { if (win) win.setIgnoreMouseEvents(!yes, { forward: true }); });
ipcMain.on('insert-text', (_e, text) => {
  if (!isMac || !text) return;
  const p = spawn(path.join(__dirname, 'flow-insert'), [], { stdio: ['pipe', 'ignore', 'ignore'] });
  p.stdin.write(String(text)); p.stdin.end();
});
ipcMain.on('open-app', () => { spawn('open', ['-a', 'Brok Bot'], { stdio: 'ignore' }).on('error', () => {}); });
ipcMain.on('quit', () => app.quit());

app.on('will-quit', () => { globalShortcut.unregisterAll(); tap?.kill(); });
app.on('window-all-closed', () => {});
