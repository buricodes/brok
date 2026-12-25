import type { ServerResponse } from 'node:http';
import { outsidePicture } from './outsidePicture.ts';
import { pictureType } from './pictureType.ts';
import { readPicture } from './repository.ts';

function sendPicture(response: ServerResponse, body: Buffer | null) {
  const type = body && pictureType(body);
  if (!type) {
    response.writeHead(404);
    return response.end();
  }
  response.writeHead(200, {
    'content-type': type,
    'x-content-type-options': 'nosniff',
    'cache-control': 'private, max-age=86400',
  });
  response.end(body);
}

export const serve = (response: ServerResponse, key: string | null) =>
  sendPicture(response, readPicture(key));
export const serveOutside = async (response: ServerResponse, link: string | null) =>
  sendPicture(response, await outsidePicture(link || ''));
