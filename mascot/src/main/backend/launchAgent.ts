import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const LABEL = 'local.brok.backend';
const AGENT = path.join(os.homedir(), 'Library/LaunchAgents', `${LABEL}.plist`);
const PROGRAM = /<key>ProgramArguments<\/key><array><string>([^<]+)<\/string>/;

export function isHostedElsewhere() {
  if (!fs.existsSync(AGENT)) return false;
  const program = PROGRAM.exec(fs.readFileSync(AGENT, 'utf8'))?.[1];
  return !!program && fs.existsSync(program) && !program.startsWith(path.dirname(process.execPath));
}

export function agentFile(folder: string, logs: string) {
  const settings = {
    ELECTRON_RUN_AS_NODE: '1',
    BROK_LOG: path.join(logs, 'brok-calls.log'),
    PATH: `${os.homedir()}/.local/bin:/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin`,
    HOME: os.homedir(),
  };
  return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>${LABEL}</string>
  <key>ProgramArguments</key><array><string>${process.execPath}</string><string>${path.join(folder, 'server.mjs')}</string></array>
  <key>WorkingDirectory</key><string>${folder}</string>
  <key>EnvironmentVariables</key><dict>${Object.entries(settings)
    .map(([name, value]) => `<key>${name}</key><string>${value}</string>`)
    .join('')}</dict>
  <key>RunAtLoad</key><true/><key>KeepAlive</key><true/>
  <key>ProcessType</key><string>Background</string>
  <key>StandardOutPath</key><string>${path.join(logs, 'brok-backend.log')}</string>
  <key>StandardErrorPath</key><string>${path.join(logs, 'brok-backend.log')}</string>
</dict></plist>
`;
}

export function runAsAgent(folder: string) {
  const logs = path.join(os.homedir(), 'Library/Logs/Brok');
  fs.mkdirSync(logs, { recursive: true });
  const wanted = agentFile(folder, logs);
  const user = `gui/${process.getuid?.()}`;
  fs.mkdirSync(path.dirname(AGENT), { recursive: true });
  if (!fs.existsSync(AGENT) || fs.readFileSync(AGENT, 'utf8') !== wanted) {
    spawnSync('/bin/launchctl', ['bootout', `${user}/${LABEL}`]);
    fs.writeFileSync(AGENT, wanted);
  }
  spawnSync('/bin/launchctl', ['bootstrap', user, AGENT]);
  spawnSync('/bin/launchctl', ['kickstart', `${user}/${LABEL}`]);
}
