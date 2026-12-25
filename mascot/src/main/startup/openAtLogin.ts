import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { app } from 'electron';

const FILE = path.join(os.homedir(), 'Library/LaunchAgents/local.brok.mascot.plist');

export const loginItem = (bundle: string) => `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>local.brok.mascot</string>
  <key>ProgramArguments</key>
  <array>
    <string>/usr/bin/open</string>
    <string>-a</string>
    <string>${bundle}</string>
    <string>--args</string>
    <string>--login</string>
  </array>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><false/>
</dict>
</plist>
`;

export function openAtLogin() {
  const bundle = path.resolve(process.execPath, '../../..');
  if (!app.isPackaged || !bundle.endsWith('.app')) return;
  const wanted = loginItem(bundle);
  try {
    if (fs.existsSync(FILE) && fs.readFileSync(FILE, 'utf8') === wanted) return;
    fs.mkdirSync(path.dirname(FILE), { recursive: true });
    fs.writeFileSync(FILE, wanted);
  } catch {}
}
