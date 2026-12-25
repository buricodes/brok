import fs from 'node:fs';

export interface ImageSize {
  width: number;
  height: number;
}

const HEADER_BYTES = 256 * 1024;
const PNG_START = 0x89504e47;
const FOURTEEN_BITS = 0x3fff;
const JPEG_MARK = 0xff;
const JPEG_START = 0xd8;
const FIRST_FRAME = 0xc0;
const LAST_FRAME = 0xcf;
const NOT_FRAMES = [0xc4, 0xc8, 0xcc];
const JPEG_FRAME_BYTES = 9;

const textAt = (bytes: Buffer, start: number, end: number) => bytes.toString('ascii', start, end);

function webpSize(bytes: Buffer): ImageSize | null {
  const kind = textAt(bytes, 12, 16);
  if (kind === 'VP8X') return { width: 1 + bytes.readUIntLE(24, 3), height: 1 + bytes.readUIntLE(27, 3) };
  if (kind === 'VP8L') {
    const packed = bytes.readUInt32LE(21);
    return { width: 1 + (packed & FOURTEEN_BITS), height: 1 + ((packed >> 14) & FOURTEEN_BITS) };
  }
  if (kind !== 'VP8 ') return null;
  return { width: bytes.readUInt16LE(26) & FOURTEEN_BITS, height: bytes.readUInt16LE(28) & FOURTEEN_BITS };
}

const isFrame = (mark: number) => mark >= FIRST_FRAME && mark <= LAST_FRAME && !NOT_FRAMES.includes(mark);

function jpegSize(bytes: Buffer, length: number): ImageSize | null {
  let place = 2;
  while (place < length - JPEG_FRAME_BYTES) {
    if (bytes[place] !== JPEG_MARK) {
      place++;
      continue;
    }
    const partLength = bytes.readUInt16BE(place + 2);
    if (isFrame(bytes[place + 1]!))
      return { width: bytes.readUInt16BE(place + 7), height: bytes.readUInt16BE(place + 5) };
    place += 2 + partLength;
  }
  return null;
}

export function sizeInHeader(file: string): ImageSize | null {
  const handle = fs.openSync(file, 'r');
  const bytes = Buffer.alloc(HEADER_BYTES);
  const length = fs.readSync(handle, bytes, 0, bytes.length, 0);
  fs.closeSync(handle);
  if (bytes.readUInt32BE(0) === PNG_START)
    return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
  if (textAt(bytes, 0, 3) === 'GIF') return { width: bytes.readUInt16LE(6), height: bytes.readUInt16LE(8) };
  if (textAt(bytes, 0, 4) === 'RIFF' && textAt(bytes, 8, 12) === 'WEBP') return webpSize(bytes);
  return bytes[0] === JPEG_MARK && bytes[1] === JPEG_START ? jpegSize(bytes, length) : null;
}
