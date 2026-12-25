import fs from 'node:fs';
import path from 'node:path';

const RUNS_WHEN_OPENED = new Set(
  (
    'app command tool sh bash zsh csh ksh fish terminal workflow action scpt scptd applescript osascript jxa ' +
    'pkg mpkg dmg iso jar jnlp py pyw pl rb php desktop appimage run bin exe bat cmd msi vbs ps1 ' +
    'mobileconfig provisionprofile prefpane saver qlgenerator kext plugin bundle shortcut ' +
    'inetloc fileloc webloc url ftploc vncloc sshloc afploc'
  ).split(' '),
);

const isProgram = (file: string) => {
  const stats = fs.statSync(file);
  return stats.isFile() && (stats.mode & 0o111) !== 0;
};

export function runsWhenOpened(given: string) {
  const file = fs.realpathSync(given);
  const ending = path.extname(file).slice(1).toLowerCase();
  return RUNS_WHEN_OPENED.has(ending) || (!ending && isProgram(file));
}
