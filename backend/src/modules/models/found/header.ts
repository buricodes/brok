import fs from 'node:fs';

const START_OF_FILE = 32 * 1024 * 1024;
const MARK = 'GGUF';
const TEXT = 8;
const WHOLE_NUMBER = 4;
const LONGEST_TEMPLATE = 1024 * 1024;

export interface Header {
  template: string;
  room: number;
}

const read = new Map<string, Header>();

function startOf(file: string) {
  const opened = fs.openSync(file, 'r');
  try {
    const start = Buffer.alloc(Math.min(START_OF_FILE, fs.fstatSync(opened).size));
    fs.readSync(opened, start, 0, start.length, 0);
    return start;
  } finally {
    fs.closeSync(opened);
  }
}

function valueAfter(start: Buffer, name: string, type: number) {
  for (let at = start.indexOf(name); at >= 0; at = start.indexOf(name, at + 1)) {
    const end = at + name.length;
    if (end + 12 > start.length) return -1;
    if (start.readUInt32LE(end) === type) return end + 4;
  }
  return -1;
}

function textAfter(start: Buffer, name: string) {
  const at = valueAfter(start, name, TEXT);
  if (at < 0) return '';
  const length = Number(start.readBigUInt64LE(at));
  return length > LONGEST_TEMPLATE ? '' : start.toString('utf8', at + 8, at + 8 + length);
}

function numberAfter(start: Buffer, name: string) {
  const at = valueAfter(start, name, WHOLE_NUMBER);
  return at < 0 ? 0 : start.readUInt32LE(at);
}

function describe(file: string): Header {
  const start = startOf(file);
  if (start.toString('latin1', 0, MARK.length) !== MARK) return { template: '', room: 0 };
  return {
    template:
      textAfter(start, 'tokenizer.chat_template') + textAfter(start, 'tokenizer.chat_template.tool_use'),
    room: numberAfter(start, '.context_length'),
  };
}

export function headerOf(file: string): Header {
  const { size, mtimeMs } = fs.statSync(file);
  const version = `${file}:${size}:${mtimeMs}`;
  const known = read.get(version) ?? describe(file);
  read.set(version, known);
  return known;
}
