import fs from 'node:fs';
import path from 'node:path';
import { downloads, freeName, safeName } from '../../lib/downloads.ts';
import { mascotPost } from '../../lib/notchLink.ts';
import * as Platform from '../../lib/platform.ts';
import { frameAddress } from './address.ts';
import { makePowerPoint } from './decks/powerpoint/powerpoint.ts';
import { readSlides } from './repository.ts';
import type { StoredPage } from './types.ts';

const EXPORT_TIMEOUT_MS = 90_000;
const FILE_KINDS = ['pdf', 'pptx', 'png'];

interface Drawn {
  error?: string;
  files?: string[];
}

const savedAs = (file: string, said: string) => ({ path: file, name: path.basename(file), said });

function saveFile(name: string, extension: string, content: Buffer, said: string) {
  const file = freeName(downloads(), name, extension);
  fs.writeFileSync(file, content);
  return savedAs(file, said);
}

function freeFolder(name: string) {
  const wanted = path.join(downloads(), name);
  let folder = wanted;
  for (let number = 2; fs.existsSync(folder); number++) folder = `${wanted} ${number}`;
  return folder;
}

function savePictures(name: string, pictures: string[]) {
  const folder = freeFolder(name);
  fs.mkdirSync(folder);
  pictures.forEach((picture, index) => {
    const file = path.join(folder, `Slide ${String(index + 1).padStart(2, '0')}.png`);
    fs.writeFileSync(file, Buffer.from(picture, 'base64'));
  });
  const count = `${pictures.length} ${pictures.length === 1 ? 'picture' : 'pictures'}`;
  return savedAs(folder, `${count} saved to Downloads`);
}

async function drawInApp(page: StoredPage, kind: string, slideCount: number) {
  const url = frameAddress(page, `&print=1${kind === 'png' ? '&w=1920' : ''}`);
  const order = { url, as: kind, deck: !!page.deck, count: slideCount };
  const drawn: Drawn = await mascotPost('/page/save', order, { timeoutMs: EXPORT_TIMEOUT_MS })
    .then(response => response.json())
    .catch(() => ({ error: 'away' }));
  if (drawn.error === 'away')
    throw new Error('Brok could not reach its app. Open Brok again and try once more.');
  if (drawn.error || !drawn.files?.length) throw new Error('That did not work. Try again.');
  return drawn.files;
}

export async function exportPage(page: StoredPage, kind: string) {
  const slides = page.deck ? readSlides(page) : null;
  const name = safeName(page.title);
  if (!FILE_KINDS.includes(kind) || (kind !== 'pdf' && !slides)) throw new Error('Unknown kind of file');
  if (kind === 'pptx') {
    const content = await makePowerPoint(page, slides!, page.deck!);
    return saveFile(name, 'pptx', content, 'Saved to Downloads for PowerPoint');
  }
  if (!Platform.MAC)
    throw new Error(
      slides
        ? 'Here Brok can save a deck for PowerPoint. PDF and pictures need the Mac app.'
        : 'Saving a PDF needs the Mac app.',
    );
  const files = await drawInApp(page, kind, slides?.length || 0);
  if (kind === 'pdf')
    return saveFile(name, 'pdf', Buffer.from(files[0]!, 'base64'), 'Saved to Downloads as a PDF');
  return savePictures(name, files);
}
