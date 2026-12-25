import type { BrowserWindow } from 'electron';
import { wait } from '../lib/wait.ts';
import type { SaveOrder } from './schema.ts';
import { homeOf, sealedWindow, useWindow } from './sealed.ts';

const WORLD = 79;
const SAVE_MS = 80_000;
const SLIDE = { width: 1920, height: 1080 };
const PAPER_WIDTH = 794;
const SLIDES_MAX = 40;

async function printPaper({ webContents }: BrowserWindow) {
  const margins = { top: 0, bottom: 0, left: 0, right: 0 };
  const paper = await webContents.printToPDF({ printBackground: true, preferCSSPageSize: true, margins });
  return paper.toString('base64');
}

async function pictureSlide({ webContents }: BrowserWindow, number: number) {
  const code = `new Promise(done => {
      document.querySelectorAll('.dsl').forEach((slide, i) => { slide.style.display = i === ${number} ? '' : 'none'; });
      requestAnimationFrame(() => requestAnimationFrame(done));
    })`;
  await webContents.executeJavaScriptInIsolatedWorld(WORLD, [{ code }]);
  await wait(120);
  const picture = await webContents.capturePage({ x: 0, y: 0, ...SLIDE });
  return picture.toPNG().toString('base64');
}

export async function saveOwnPage({ url, as, deck, count }: SaveOrder) {
  const home = homeOf(url);
  if (!home) return { error: 'local' };
  const asPictures = !!deck && as === 'png';
  const window = sealedWindow({
    partition: 'page-save',
    home,
    mayLoad: address =>
      address.startsWith(`${home}/brok/app/page-frame?`) ||
      address.startsWith(`${home}/brok/app/page-image/`),
    size: {
      width: asPictures ? SLIDE.width : PAPER_WIDTH,
      height: SLIDE.height,
      useContentSize: true,
      enableLargerThanScreen: true,
    },
  });
  return useWindow(window, url, SAVE_MS, async () => {
    await wait(deck ? 300 : 1300);
    if (!asPictures) return { files: [await printPaper(window)] };
    const files: string[] = [];
    for (let i = 0; i < Math.min(count, SLIDES_MAX); i++) files.push(await pictureSlide(window, i));
    return { files };
  });
}
