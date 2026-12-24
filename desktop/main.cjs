const { app, Tray, Menu, nativeImage, globalShortcut, shell } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const os = require('node:os');
const AW = require('./appwindow.cjs');

app.setName('Brok');
if (!app.requestSingleInstanceLock()) {
  app.quit();
  process.exit(0);
}

const hidden = process.argv.includes('--hidden');
const AUTOSTART = path.join(
  process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'),
  'autostart',
  'brok.desktop',
);
const launcher = () => process.env.APPIMAGE || path.join(os.homedir(), '.local/bin/brok-app');
let tray = null;

function autostartOn() {
  return fs.existsSync(AUTOSTART);
}
function setAutostart(on) {
  if (!on) return fs.rmSync(AUTOSTART, { force: true });
  fs.mkdirSync(path.dirname(AUTOSTART), { recursive: true });
  fs.writeFileSync(
    AUTOSTART,
    `[Desktop Entry]\nType=Application\nName=Brok\nComment=Your team of AI Bots\nExec="${launcher()}" --hidden\nIcon=brok\nTerminal=false\nX-GNOME-Autostart-enabled=true\n`,
  );
}

function setupTray() {
  try {
    tray = new Tray(
      nativeImage.createFromPath(path.join(__dirname, 'tray.png')).resize({ width: 22, height: 22 }),
    );
  } catch {
    return;
  }
  tray.setToolTip('Brok');
  const menu = () =>
    Menu.buildFromTemplate([
      { label: 'Open Brok', click: () => AW.openMain() },
      { type: 'separator' },
      {
        label: 'Start Brok when I log in',
        type: 'checkbox',
        checked: autostartOn(),
        click: i => {
          setAutostart(i.checked);
          tray.setContextMenu(menu());
        },
      },
      {
        label: 'Open logs folder',
        click: () =>
          shell.openPath(
            path.join(process.env.XDG_DATA_HOME || path.join(os.homedir(), '.local/share'), 'brok', 'logs'),
          ),
      },
      { type: 'separator' },
      { label: 'Quit Brok', click: () => app.quit() },
    ]);
  tray.setContextMenu(menu());
  tray.on('click', () => AW.openMain());
}

app.on('second-instance', () => AW.openMain());
app.on('window-all-closed', () => {
  if (!tray) app.quit();
});
app.on('before-quit', () => AW.stopBackend());
app.on('will-quit', () => globalShortcut.unregisterAll());

app.whenReady().then(async () => {
  if (!fs.existsSync(AUTOSTART) && !fs.existsSync(path.join(app.getPath('userData'), '.asked-autostart'))) {
    setAutostart(true);
    fs.mkdirSync(app.getPath('userData'), { recursive: true });
    fs.writeFileSync(path.join(app.getPath('userData'), '.asked-autostart'), '1');
  }
  setupTray();
  try {
    globalShortcut.register('Control+Alt+B', () => AW.openMain());
  } catch {}
  await AW.start({ openIfSetup: true });
  if (!hidden) AW.openMain();
});
