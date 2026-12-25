import { fetched } from '../webRead/index.ts';
import { mayVisit } from './mayVisit.ts';
import { pictureType } from './pictureType.ts';
import { keyOf, makeFolder, readPicture, writePicture } from './repository.ts';

const LARGEST_PICTURE = 20e6;

async function fetchPicture(link: string) {
  const { status, body } = await fetched(link, { mostBytes: LARGEST_PICTURE });
  if (status !== 200 || !pictureType(body)) return null;
  makeFolder();
  writePicture(link, body);
  return body;
}

export async function outsidePicture(link: string) {
  if (!mayVisit(link)) return null;
  return readPicture(keyOf(link)) || fetchPicture(link).catch(() => null);
}
