import { app } from 'electron';
import { runAppleScript } from '../lib/appleScript.ts';

const icons = new Map<string, string>();

async function readIcon(bundleId: string) {
  const id = bundleId.replace(/[^\w.-]/g, '');
  const file = await runAppleScript(`POSIX path of (path to application id "${id}")`);
  if (!file) return '';
  return app
    .getFileIcon(file, { size: 'normal' })
    .then(icon => icon.toDataURL())
    .catch(() => '');
}

export async function appIcon(bundleId: string) {
  if (!bundleId) return '';
  const icon = icons.get(bundleId) ?? (await readIcon(bundleId));
  icons.set(bundleId, icon);
  return icon;
}
