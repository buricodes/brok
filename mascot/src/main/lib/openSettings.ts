import { spawn } from 'node:child_process';

const SECURITY = 'x-apple.systempreferences:com.apple.preference.security';

export function openSettings(pane: string) {
  const opening = spawn('/usr/bin/open', [`${SECURITY}?${pane}`], { detached: true, stdio: 'ignore' });
  opening.on('error', () => {});
  opening.unref();
}

export const openDiskSettings = () => openSettings('Privacy_AllFiles');
export const openScreenSettings = () => openSettings('Privacy_ScreenCapture');
