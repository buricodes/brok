const { app, BrowserWindow, globalShortcut, ipcMain, screen, Tray, Menu, nativeImage, systemPreferences, clipboard } = require('electron');
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');

const insLog = (m) => { try { fs.appendFileSync(path.join(os.homedir(), 'Brok/flow-insert.log'), new Date().toString() + ' ' + m + '\n'); } catch {} };
let keytap = null;
try { keytap = require(path.join(__dirname, 'keytap.node')); } catch (e) { insLog('keytap load failed: ' + e.message); }

// TCC grants Accessibility/Input Monitoring per binary, and attributes anything INSIDE an .app bundle to the
// bundle itself. So the key-posting helpers must live standalone, outside the bundle, to be granted on their own.
const HELPER_DIR = path.join(os.homedir(), 'Brok', 'bin');
const FLOW_INSERT = path.join(HELPER_DIR, 'flow-insert');
function installHelpers() {
  try { fs.mkdirSync(HELPER_DIR, { recursive: true }); fs.copyFileSync(path.join(__dirname, 'flow-insert'), FLOW_INSERT); fs.chmodSync(FLOW_INSERT, 0o755); } catch {}
}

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
    { label: 'Talk to Brok  (click the notch)', click: () => win?.webContents.send('ptt-toggle') },
    { label: 'Dictate  (hold ⌃⌘)', enabled: false },
    { type: 'separator' },
    { label: 'Set up dictation (Accessibility)…', click: setupDictation },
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

// Hold Control+Command to dictate: poll the live modifier state in-process (a state query, no Input Monitoring
// needed). Press and hold ⌃⌘ to start, release to insert. Talking to Brok is a click on the notch.
let chordActive = false;
function startChordWatch() {
  if (!keytap || !keytap.flags) return;
  setInterval(() => {
    let f = 0; try { f = keytap.flags(); } catch { return; }
    const held = (f & 0x40000) && (f & 0x100000); // kCGEventFlagMaskControl & kCGEventFlagMaskCommand
    if (held && !chordActive) { chordActive = true; win?.webContents.send('dictate-start'); }
    else if (!held && chordActive) { chordActive = false; win?.webContents.send('dictate-stop'); }
  }, 60);
}

app.whenReady().then(() => {
  if (isMac) {
    app.dock?.hide();
    installHelpers();
  }
  createWindow();
  setupTray();
  startChordWatch();
});

ipcMain.on('interactive', (_e, yes) => { if (win) win.setIgnoreMouseEvents(!yes, { forward: true }); });
ipcMain.on('insert-text', (_e, text) => {
  if (!isMac || !text) return;
  const str = String(text);
  if (keytap) {
    insLog('keytap trusted=' + keytap.trusted() + ' len=' + str.length);
    const prev = clipboard.readText();
    clipboard.writeText(str);
    setTimeout(() => {
      try { keytap.pressCmdV(); } catch (e) { insLog('pressCmdV error: ' + e.message); }
      setTimeout(() => { if (clipboard.readText() === str) clipboard.writeText(prev); }, 300);
    }, 20);
    return;
  }
  const p = spawn(FLOW_INSERT, [], { stdio: ['pipe', 'ignore', 'ignore'] });
  p.on('error', () => {});
  p.stdin.write(str); p.stdin.end();
});
// Live dictation: delete back then type the new tail, so streamed transcript self-corrects in place.
ipcMain.on('live-type', (_e, { back, text }) => {
  if (!isMac || !keytap) return;
  try { if (back > 0) keytap.backspace(back); if (text) keytap.typeText(String(text)); } catch {}
});
// Dictation posts the paste from inside Brok itself (native keytap), so it runs under the app's own
// Accessibility grant. Prompt for that grant and open the pane; the user enables "Brok".
function setupDictation() {
  try { systemPreferences.isTrustedAccessibilityClient(true); } catch {}
  setTimeout(() => spawn('open', ['x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility'], { stdio: 'ignore' }).on('error', () => {}), 400);
}
ipcMain.on('open-app', () => { spawn('open', ['-a', 'Brok Bot'], { stdio: 'ignore' }).on('error', () => {}); });
ipcMain.on('quit', () => app.quit());

app.on('will-quit', () => { globalShortcut.unregisterAll(); tap?.kill(); });
app.on('window-all-closed', () => {});
