import fs from 'node:fs';
import os from 'node:os';
import * as Config from '../../config/config.ts';

const GB = 1024 ** 3;
const MINUTE_MS = 60_000;
const SMALL_MAC = 16;
const TINY_MAC = 8;
const MOST_COMPUTERS = 6;

function freeDisk() {
  try {
    const { bavail, bsize } = fs.statfsSync(os.homedir());
    return (bavail * bsize) / GB;
  } catch {
    return 0;
  }
}

function computersFor(ram: number) {
  if (ram <= SMALL_MAC) return 1;
  return ram <= 32 ? 2 : 3;
}

function memoryFor(ram: number) {
  if (ram <= TINY_MAC) return '1g';
  return ram <= SMALL_MAC ? '1536m' : '2g';
}

export function budget() {
  const ram = Math.round(os.totalmem() / GB);
  const picked = Number(Config.get().boxMax);
  const auto = computersFor(ram);
  const isSmall = ram <= SMALL_MAC;
  return {
    ram,
    freeDisk: Math.round(freeDisk()),
    auto,
    picked: picked > 0,
    max: picked > 0 ? Math.min(MOST_COMPUTERS, picked) : auto,
    memory: memoryFor(ram),
    shm: isSmall ? '512m' : '1g',
    idleMs: (isSmall ? 10 : 30) * MINUTE_MS,
  };
}
