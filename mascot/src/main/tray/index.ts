import { Menu, nativeImage, Tray } from 'electron';
import { inAppFolder } from '../lib/appFolder.ts';
import { onTrayChange } from '../lib/trayChanges.ts';
import { trayItems } from './menu.ts';

const ICON_SIZE = 18;
const SHARPNESS = [1, 2, 3];

function trayIcon() {
  const picture = nativeImage.createFromPath(inAppFolder('tray.png'));
  const icon = nativeImage.createEmpty();
  for (const scaleFactor of SHARPNESS) {
    const side = ICON_SIZE * scaleFactor;
    const buffer = picture.resize({ width: side, height: side, quality: 'best' }).toPNG();
    icon.addRepresentation({ scaleFactor, buffer });
  }
  return icon;
}

export function createTray() {
  const tray = new Tray(trayIcon());
  const draw = () => tray.setContextMenu(Menu.buildFromTemplate(trayItems()));
  tray.setToolTip('Brok');
  draw();
  onTrayChange(draw);
}
