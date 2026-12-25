import fs from 'node:fs';
import path from 'node:path';
import * as Platform from '../../../lib/platform.ts';
import { WORK_FOLDER } from './folder.ts';
import { outputOf } from './program.ts';

const SIZE = '128';
const READ_NAME_MS = 3000;
const DRAW_MS = 8000;
const APP_FOLDERS = [
  '/Applications',
  '/Applications/Utilities',
  '/System/Applications',
  '/System/Applications/Utilities',
  path.join(Platform.HOME, 'Applications'),
  '/System/Library/CoreServices',
];
const OTHER_NAMES: Record<string, string[]> = {
  'VS Code': ['Visual Studio Code'],
  Brave: ['Brave Browser'],
  Zoom: ['zoom.us'],
  iTerm: ['iTerm', 'iTerm2'],
  TV: ['TV'],
  'Microsoft Teams': ['Microsoft Teams', 'Microsoft Teams (work or school)'],
};

function appNamed(name: string) {
  const names = [...(OTHER_NAMES[name] || []), name];
  const places = names.flatMap(each => APP_FOLDERS.map(folder => path.join(folder, `${each}.app`)));
  return places.find(place => fs.existsSync(place)) || null;
}

async function ownIconOf(app: string) {
  const plist = path.join(app, 'Contents/Info.plist');
  const words = ['-c', 'Print CFBundleIconFile', plist];
  const output = await outputOf('/usr/libexec/PlistBuddy', words, READ_NAME_MS);
  const name = output ? output.toString().trim() : '';
  if (!name) return null;
  const file = path.join(app, 'Contents/Resources', /\.icns$/i.test(name) ? name : `${name}.icns`);
  return fs.existsSync(file) ? file : null;
}

async function drawPreview(app: string, file: string) {
  const folder = fs.mkdtempSync(path.join(WORK_FOLDER, 'ql-'));
  await outputOf('qlmanage', ['-t', '-s', SIZE, '-o', folder, app], DRAW_MS);
  const drawn = fs.readdirSync(folder).find(name => name.endsWith('.png'));
  if (drawn) fs.renameSync(path.join(folder, drawn), file);
  fs.rmSync(folder, { recursive: true, force: true });
}

export async function findAppIcon(name: string, file: string) {
  const app = appNamed(name);
  if (!app) return false;
  const icon = await ownIconOf(app);
  if (icon) await outputOf('sips', ['-s', 'format', 'png', '-Z', SIZE, icon, '--out', file], DRAW_MS);
  if (!icon || !fs.existsSync(file)) await drawPreview(app, file);
  return fs.existsSync(file);
}
