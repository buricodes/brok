import { execFile, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { has, HOME, MAC } from './system.ts';

const FILE_MANAGER_MS = 3000;
const PICK_MS = 300_000;
const LONGEST_NOTICE = 240;
const SHOW_NOTICE = ['on run {message, title}', 'display notification message with title title', 'end run'];
const CHOOSE_FILE = [
  'on run {question}',
  'POSIX path of (choose file with prompt question of type {"brokbackup", "public.data"})',
  'end run',
];
const LONGEST_TITLE = 120;
const LONGEST_MESSAGE = 400;

const start = (program: string, options: string[]) => void execFile(program, options, () => {});

export function open(target: string) {
  if (process.env.BROK_OPENED) return fs.appendFileSync(process.env.BROK_OPENED, target + '\n');
  if (MAC) start('/usr/bin/open', [target]);
  else if (has('xdg-open')) start('xdg-open', [target]);
}

function showInFileManager(file: string) {
  if (!has('dbus-send')) return false;
  const request = [
    '--session',
    '--dest=org.freedesktop.FileManager1',
    '--type=method_call',
    '/org/freedesktop/FileManager1',
    'org.freedesktop.FileManager1.ShowItems',
    `array:string:file://${encodeURI(file)}`,
    'string:',
  ];
  return spawnSync('dbus-send', request, { stdio: 'ignore', timeout: FILE_MANAGER_MS }).status === 0;
}

export function reveal(file: string) {
  if (MAC) return start('/usr/bin/open', ['-R', file]);
  if (showInFileManager(file)) return;
  const isFolder = fs.existsSync(file) && fs.statSync(file).isDirectory();
  open(isFolder ? file : path.dirname(file));
}

function moveInto(folder: string, files: string[]) {
  for (const file of files) fs.renameSync(file, path.join(folder, path.basename(file)));
}

export function trash(...files: string[]) {
  if (process.env.BROK_TRASH) return moveInto(process.env.BROK_TRASH, files);
  const { status } = MAC ? spawnSync('/usr/bin/trash', files) : spawnSync('gio', ['trash', ...files]);
  if (status !== 0) throw new Error('It could not be moved to the Trash');
}

const appleScript = (lines: string[], ...texts: string[]) => [
  ...lines.flatMap(line => ['-e', line]),
  '--',
  ...texts,
];
const shortened = (text: unknown) => String(text).slice(0, LONGEST_NOTICE);

export function notify(title: unknown, message: unknown) {
  if (process.env.BROK_OPENED) return fs.appendFileSync(process.env.BROK_OPENED, `${title}: ${message}\n`);
  if (MAC) {
    start('osascript', appleScript(SHOW_NOTICE, shortened(message), shortened(title)));
  } else if (has('notify-send')) {
    const words = [String(title).slice(0, LONGEST_TITLE), String(message).slice(0, LONGEST_MESSAGE)];
    start('notify-send', ['-a', 'Brok', '--', ...words]);
  }
}

function filePicker(prompt: string): [program: string, options: string[]] | null {
  if (MAC) return ['/usr/bin/osascript', appleScript(CHOOSE_FILE, prompt)];
  if (has('zenity')) return ['zenity', ['--file-selection', `--title=${prompt}`]];
  if (has('kdialog')) return ['kdialog', ['--getopenfilename', HOME, '--title', prompt]];
  return null;
}

export async function pickFile(prompt: string) {
  const picker = filePicker(prompt);
  if (!picker) return null;
  const [program, options] = picker;
  return new Promise<string | null>(resolve => {
    execFile(program, options, { timeout: PICK_MS }, (error, picked) =>
      resolve(error ? null : picked.trim()),
    );
  });
}
