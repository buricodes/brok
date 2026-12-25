import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app } from 'electron';

const FILE = path.join(
  process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'),
  'autostart',
  'brok.desktop',
);

const launcher = () => process.env.APPIMAGE || path.join(os.homedir(), '.local/bin/brok-app');

export const autostartEntry = (program: string) =>
  `[Desktop Entry]\nType=Application\nName=Brok\nComment=Your team of AI Bots\nExec="${program}" --hidden\nIcon=brok\nTerminal=false\nX-GNOME-Autostart-enabled=true\n`;

export const isAutostartOn = () => fs.existsSync(FILE);

export function setAutostart(on: boolean) {
  if (!on) return fs.rmSync(FILE, { force: true });
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, autostartEntry(launcher()));
}

export function autostartOnFirstRun() {
  const folder = app.getPath('userData');
  const asked = path.join(folder, '.asked-autostart');
  if (isAutostartOn() || fs.existsSync(asked)) return;
  setAutostart(true);
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(asked, '1');
}
