import os from 'node:os';
import * as Platform from '../lib/platform.ts';

const ENOUGH_MEMORY_GB = 16;
const ENOUGH_CORES = 8;
const MOST_AT_ONCE = 8;
const MOST_ON_WEAK_MACHINE = 2;
const MEMORY_PER_BOT_GB = 4;
const CORES_PER_BOT = 2;

export function machine() {
  const cores = os.cpus().length;
  const memGB = Math.round(os.totalmem() / 1024 ** 3);
  const chip = Platform.cpuName() || (os.cpus()[0]?.model ?? '');
  const weak = memGB < ENOUGH_MEMORY_GB || cores < ENOUGH_CORES;
  const byCores = Math.floor(cores / CORES_PER_BOT);
  const byMemory = Math.floor(memGB / MEMORY_PER_BOT_GB);
  const most = weak ? MOST_ON_WEAK_MACHINE : MOST_AT_ONCE;
  return { cores, memGB, chip, weak, suggestedParallel: Math.max(1, Math.min(byCores, byMemory, most)) };
}
