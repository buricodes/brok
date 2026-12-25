import fs from 'node:fs';
import path from 'node:path';
import * as Config from '../../../config/config.ts';
import * as Platform from '../../../lib/platform.ts';
import * as BotComputer from '../../computers/index.ts';
import { download, hasRoomFor, installApp, withTemporaryFolder } from '../installing.ts';
import { openInBackground, runProgram } from '../programs.ts';
import type { Guide, Plan } from '../types.ts';

const APP = '/Applications/Docker.app';
const MAKER = '9BNSXJN65R';
const CHIP = process.arch === 'arm64' ? 'arm64' : 'amd64';
const DOWNLOAD = `https://desktop.docker.com/mac/main/${CHIP}/Docker.dmg`;
const NEEDED_GB = 6;
const OPEN_TIME = 180_000;
const START_TRIES = 6;
const START_PAUSE = 2000;
const BUILD_PAUSE = 1500;

async function installFrom(image: string, disk: string) {
  const attach = ['attach', '-nobrowse', '-readonly', '-mountpoint', disk, image];
  await runProgram('/usr/bin/hdiutil', attach, OPEN_TIME);
  try {
    await installApp(path.join(disk, 'Docker.app'), MAKER);
  } finally {
    await runProgram('/usr/bin/hdiutil', ['detach', '-force', disk]).catch(() => {});
  }
}

const install = (guide: Guide) =>
  withTemporaryFolder(async folder => {
    if (!(await hasRoomFor(NEEDED_GB)))
      throw new Error('There is not enough free disk space. Docker needs about 6 GB.');
    const image = path.join(folder, 'Docker.dmg');
    await download(DOWNLOAD, image, guide);
    await installFrom(image, path.join(folder, 'disk'));
  });

async function openDocker(guide: Guide) {
  if (!(await BotComputer.up()) && Platform.MAC && fs.existsSync(APP)) await openInBackground(APP);
  for (let tries = 0; tries < START_TRIES && !(await BotComputer.up()); tries++)
    await guide.rest(START_PAUSE);
}

async function waitForTerms(guide: Guide) {
  while (!(await BotComputer.up())) {
    await guide.you({ until: BotComputer.up });
    if (!(await BotComputer.up()))
      guide.warn('Docker is not running yet. It can take a minute after you accept.');
  }
}

async function buildComputer(guide: Guide) {
  Config.set({ boxes: true });
  if (!(await BotComputer.info()).imageReady) {
    BotComputer.buildImage();
    while (BotComputer.building()) await guide.rest(BUILD_PAUSE);
  }
  BotComputer.available.reset();
  if (!(await BotComputer.info()).imageReady)
    throw new Error("The Bots' computer could not be built. Check your internet connection and try again.");
}

export const docker: Plan = {
  auto: () =>
    (Platform.MAC || BotComputer.installed()) && [
      'Download Docker Desktop',
      'Open it',
      { you: 'Accept the terms in Docker, and type your password if it asks', btn: 'I have accepted' },
      "Build the Bots' computer, about 1 GB",
    ],
  hand: Platform.MAC
    ? [
        'Install Docker Desktop from docker.com, or paste this into Terminal if you use Homebrew',
        'Open Docker and accept its terms',
        'Come back here',
      ]
    : ['Paste this into a terminal', 'Log out and in again', 'Come back here'],
  cmd: Platform.MAC
    ? 'brew install --cask docker-desktop'
    : 'curl -fsSL https://get.docker.com | sh && sudo usermod -aG docker $USER',
  note: 'Free for personal use.',
  async run(guide) {
    if (!BotComputer.installed()) await install(guide);
    guide.step(1);
    await openDocker(guide);
    guide.step(2);
    await waitForTerms(guide);
    guide.step(3);
    await buildComputer(guide);
  },
};
