import fs from 'node:fs';
import type { ServerResponse } from 'node:http';
import path from 'node:path';
import * as Platform from '../../lib/platform.ts';
import { askMaps } from './askMaps.ts';

const HOST = 'tile.openstreetmap.org';
const FOLDER = path.join(Platform.DATA, 'map-pieces');
const KEEP_MS = 30 * 864e5;
const DEEPEST = 19;
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47]);
const asking = new Map<string, Promise<Buffer | null>>();

const fileOf = (piece: string) => path.join(FOLDER, `${piece.replaceAll('/', '-')}.png`);

function pieceFrom(query: URLSearchParams) {
  const [zoom, across, down] = ['z', 'x', 'y'].map(name => Number(query.get(name) || NaN));
  if (![zoom, across, down].every(Number.isInteger) || zoom! < 0 || zoom! > DEEPEST) return null;
  const count = 2 ** zoom!;
  const isOnMap = across! >= 0 && down! >= 0 && across! < count && down! < count;
  return isOnMap ? `${zoom}/${across}/${down}` : null;
}

function keptPiece(piece: string, isAnyAgeFine = false) {
  try {
    const isFresh = Date.now() - fs.statSync(fileOf(piece)).mtimeMs < KEEP_MS;
    return isFresh || isAnyAgeFine ? fs.readFileSync(fileOf(piece)) : null;
  } catch {
    return null;
  }
}

async function fetchPiece(piece: string) {
  const response = await askMaps(HOST, `/${piece}.png`).catch(() => null);
  const body = response?.ok ? Buffer.from(await response.arrayBuffer()) : null;
  if (!body?.subarray(0, PNG.length).equals(PNG)) return keptPiece(piece, true);
  fs.mkdirSync(FOLDER, { recursive: true });
  fs.writeFileSync(fileOf(piece), body);
  return body;
}

function onlyOnce(piece: string) {
  const running = asking.get(piece);
  if (running) return running;
  const started = fetchPiece(piece).finally(() => asking.delete(piece));
  asking.set(piece, started);
  return started;
}

export const mapPiece = async (piece: string) => keptPiece(piece) || onlyOnce(piece);

export async function serveMapPiece(response: ServerResponse, query: URLSearchParams) {
  const piece = pieceFrom(query);
  const body = piece && (await mapPiece(piece));
  if (!body) return response.writeHead(404).end();
  response.writeHead(200, {
    'content-type': 'image/png',
    'x-content-type-options': 'nosniff',
    'cache-control': 'private, max-age=604800',
  });
  response.end(body);
}

function removeWhenOld(file: string) {
  try {
    if (Date.now() - fs.statSync(file).mtimeMs > KEEP_MS) fs.unlinkSync(file);
  } catch {}
}
export function removeOldPieces() {
  if (!fs.existsSync(FOLDER)) return;
  for (const name of fs.readdirSync(FOLDER)) removeWhenOld(path.join(FOLDER, name));
}
